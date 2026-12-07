/**
 * Route table for the CopyManga proxy.
 * Uses request-injected CacheStore so concurrent Workers requests never share mutable state.
 */

import { createMemoryCache, type CacheStore } from './cache.ts';
import { decryptPayload } from './crypto.ts';
import {
  parseAuthor,
  parseComicDetail,
  parseComicGrid,
  parseComicsList,
  parseFilter,
  parseHome,
  parseRank,
  parseTopicDetail,
  parseTopicList
} from './parsers.ts';
import {
  WEB_HOST,
  API_HOST,
  USER_AGENT,
  fetchHtmlPage,
  fetchJson,
  fetchText,
  forwardedHeaders,
  mobileHeaders
} from './upstream.ts';

export interface ProxyContext {
  /** Token used for this request (the caller's own, or the server fallback). */
  token: string;
  /** Server token, used as a second chance when the caller's token is limited. */
  fallbackToken?: string;
  /** Only cache when the shared server token produced the payload. */
  shared: boolean;
  /** Incoming client IP forwarded to upstream to avoid Workers subrequest blocking. */
  clientIp?: string;
  /** Request-scoped cache store (defaults to an isolated in-memory store in tests). */
  cache?: CacheStore;
}

const fallbackMemoryCache = createMemoryCache();
const JSON_HEADERS = { 'Content-Type': 'application/json; charset=utf-8' };

function json(data: unknown, status = 200): Response {
  return new Response(JSON.stringify(data), { status, headers: JSON_HEADERS });
}

async function ok(
  results: unknown,
  ttl: number,
  ctx: ProxyContext,
  key: string,
  store: CacheStore
): Promise<Response> {
  const body = JSON.stringify({ code: 200, message: '成功', results });
  const headers = ctx.shared
    ? {
        ...JSON_HEADERS,
        'Cache-Control': `public, max-age=${ttl}, stale-while-revalidate=60`,
        Vary: 'Authorization'
      }
    : { ...JSON_HEADERS, 'Cache-Control': 'private, no-store' };

  if (ctx.shared) await store.set(key, body, ttl);
  return new Response(body, { status: 200, headers });
}

function cacheKey(pathname: string, search: string, ctx: ProxyContext): string {
  return `${pathname}${search}:${ctx.shared ? 'shared' : 'user'}`;
}

/** Paths whose payload carries per-account state and must never touch the shared cache. */
function isAccountScoped(pathname: string): boolean {
  return /^\/proxy-api\/comic2\/[^/]+\/query$/.test(pathname);
}

async function passBody(
  body: string,
  ttl: number,
  ctx: ProxyContext,
  key: string,
  store: CacheStore,
  status = 200
): Promise<Response> {
  if (status !== 200) {
    return new Response(body, {
      status,
      headers: { ...JSON_HEADERS, 'Cache-Control': 'no-store' }
    });
  }
  if (ctx.shared) {
    await store.set(key, body, ttl);
    return new Response(body, {
      headers: {
        ...JSON_HEADERS,
        'Cache-Control': `public, max-age=${ttl}, stale-while-revalidate=60`,
        Vary: 'Authorization'
      }
    });
  }
  return new Response(body, {
    headers: { ...JSON_HEADERS, 'Cache-Control': 'private, no-store' }
  });
}

/** Proxy /api/* and non-decrypted /comicdetail/* calls to the upstream host. */
async function passthrough(request: Request, ctx: ProxyContext): Promise<Response> {
  const url = new URL(request.url);
  const headers: Record<string, string> = {
    'User-Agent': USER_AGENT,
    platform: '2',
    ...forwardedHeaders(ctx.clientIp)
  };

  const incomingAuth = request.headers.get('authorization');
  // Never attach the server token to /api/*: those are account-scoped endpoints.
  if (incomingAuth) headers.Authorization = incomingAuth;

  const contentType = request.headers.get('content-type');
  if (contentType) headers['Content-Type'] = contentType;

  const accept = request.headers.get('accept');
  if (accept) headers.Accept = accept;

  const method = request.method.toUpperCase();
  const body = method === 'GET' || method === 'HEAD' ? undefined : await request.text();

  const upstream = await fetch(`${WEB_HOST}${url.pathname}${url.search}`, {
    method,
    headers,
    body,
    redirect: 'follow',
    signal: AbortSignal.timeout(15000)
  });

  return new Response(upstream.body, {
    status: upstream.status,
    headers: {
      'Content-Type': upstream.headers.get('content-type') || 'application/json; charset=utf-8',
      'Cache-Control': 'private, no-store'
    }
  });
}

function isUpstreamErrorBody(html: string): boolean {
  const trimmed = html.trim();
  return trimmed.length === 0 || trimmed === 'error' || !trimmed.includes('<');
}

async function fetchUpstreamHtml(
  path: string,
  ctx: ProxyContext
): Promise<{ html: string } | { error: Response }> {
  const { status, html } = await fetchHtmlPage(path, ctx.token, ctx.clientIp);
  if (status === 404) {
    return { error: json({ code: 404, message: '内容不存在或已下架', results: null }, 404) };
  }
  if (status >= 400 || isUpstreamErrorBody(html)) {
    return { error: json({ code: 502, message: '上游服务返回异常，请稍后重试', results: null }, 502) };
  }
  return { html };
}

export async function handleProxy(request: Request, ctx: ProxyContext): Promise<Response | null> {
  const url = new URL(request.url);
  const { pathname, search } = url;
  const key = cacheKey(pathname, search, ctx);
  const store = ctx.cache ?? fallbackMemoryCache;

  const privateRoute = isAccountScoped(pathname);
  if (ctx.shared && !privateRoute) {
    const hit = await store.get(key);
    if (hit) {
      return new Response(hit, {
        headers: {
          ...JSON_HEADERS,
          'Cache-Control': 'public, max-age=60, stale-while-revalidate=60',
          Vary: 'Authorization'
        }
      });
    }
  }

  try {
    /* ------------------------- /api passthrough ------------------------- */
    if (pathname.startsWith('/api/')) return await passthrough(request, ctx);

    /* --------------------- /comicdetail/:path/chapters ------------------ */
    if (pathname.startsWith('/comicdetail/') && pathname.endsWith('/chapters')) {
      const sharedChaptersKey = `${pathname}${search}:shared`;
      if (!ctx.shared) {
        const sharedHit = await store.get(sharedChaptersKey);
        if (sharedHit) {
          return new Response(sharedHit, {
            headers: {
              ...JSON_HEADERS,
              'Cache-Control': 'private, max-age=60',
              Vary: 'Authorization'
            }
          });
        }
      }

      const pathWord = pathname.slice('/comicdetail/'.length, -'/chapters'.length);
      const dnts = request.headers.get('dnts')?.trim() || '9';

      const fetchRaw = (token?: string) =>
        fetchText(`${WEB_HOST}${pathname}`, {
          'User-Agent': USER_AGENT,
          dnts,
          platform: '2',
          Accept: 'application/json, text/javascript, */*; q=0.01',
          'Accept-Language': 'zh-CN,zh;q=0.9,en;q=0.8',
          Referer: `${WEB_HOST}/comic/${pathWord}`,
          'X-Requested-With': 'XMLHttpRequest',
          ...forwardedHeaders(ctx.clientIp),
          ...(token ? { Authorization: `Token ${token}`, Cookie: `token=${token}; webp=1` } : {})
        });

      const countChapters = async (payload: string): Promise<number | null> => {
        try {
          const parsed = JSON.parse(payload) as { results?: unknown };
          if (typeof parsed.results !== 'string' || parsed.results.length <= 32) return null;
          const catalog = await decryptPayload<{
            groups?: Record<string, { chapters?: unknown[] }>;
          }>(parsed.results);
          return Object.values(catalog.groups || {}).reduce(
            (acc, group) => acc + (group?.chapters?.length || 0),
            0
          );
        } catch {
          return null;
        }
      };

      let { text } = await fetchRaw(ctx.token);
      let chapters = await countChapters(text);

      if ((chapters === null || chapters === 0) && ctx.fallbackToken && ctx.token !== ctx.fallbackToken) {
        text = (await fetchRaw(ctx.fallbackToken)).text;
        chapters = await countChapters(text);
      }

      if ((chapters === null || chapters === 0) && ctx.token) {
        text = (await fetchRaw(undefined)).text;
        chapters = await countChapters(text);
      }

      if (chapters === null || chapters === 0) {
        return json({ code: 502, message: '章节目录暂不可用，请稍后重试', results: null }, 502);
      }

      await store.set(sharedChaptersKey, text, 300);

      return new Response(text, {
        headers: {
          ...JSON_HEADERS,
          'Cache-Control': ctx.shared ? 'public, max-age=300' : 'private, max-age=60',
          Vary: 'Authorization'
        }
      });
    }

    /* ------------------ /comicdetail/* (anything else) ------------------ */
    if (pathname.startsWith('/comicdetail/')) return await passthrough(request, ctx);

    /* -------------------- /proxy-api/chapter/:path/:id ------------------ */
    if (pathname.startsWith('/proxy-api/chapter/')) {
      const [pathWord, chapterUuid] = pathname
        .replace('/proxy-api/chapter/', '')
        .split('/');
      const chapterPath = `/comic/${encodeURIComponent(pathWord)}/chapter/${encodeURIComponent(
        chapterUuid
      )}`;

      const readKey = (html: string) => {
        const cct =
          html.match(/(?:var\s+)?cct\s*=\s*['"]([^'"]+)['"]/i)?.[1] ||
          '0p0zzpvv.nmn.oop';
        const keys = [...html.matchAll(/(?:var\s+)?contentKey\s*=\s*['"]([^'"]+)['"]/gi)]
          .map((m) => m[1].trim())
          .filter((k) => k.length > 0);
        return {
          cct,
          contentKey: keys[0] || ''
        };
      };

      let page = await fetchHtmlPage(chapterPath, ctx.token, ctx.clientIp);
      let { cct, contentKey } = readKey(page.html);

      if (!contentKey && ctx.fallbackToken && ctx.token !== ctx.fallbackToken) {
        page = await fetchHtmlPage(chapterPath, ctx.fallbackToken, ctx.clientIp);
        ({ cct, contentKey } = readKey(page.html));
      }

      if (page.status >= 500) {
        return json({ code: 502, message: '上游服务暂时不可用，请稍后重试', results: [] }, 502);
      }

      if (!contentKey) {
        if (
          page.html.includes('服務器升級中') ||
          page.html.includes('服务器升级中') ||
          page.html.includes('搬遷服務器') ||
          page.html.includes('搬迁服务器') ||
          page.html.includes('搬遷維護中') ||
          page.html.includes('搬迁维护中')
        ) {
          return json({ code: 502, message: '上游服务器维护中，章节暂不可用', results: [] }, 502);
        }
        if (page.status === 404 && !page.html.includes('comicContent')) {
          return json({ code: 404, message: '章节不存在或已下架', results: [] }, 404);
        }
        return json(
          {
            code: 502,
            message: ctx.token ? '章节内容暂不可用，请稍后重试' : '章节内容暂不可用，请登录后重试',
            results: []
          },
          502
        );
      }

      const images = await decryptPayload<Array<{ url: string }>>(contentKey, cct);
      return ok(images, 1800, ctx, key, store);
    }

    /* -------------------------- /proxy-api/comic ------------------------ */
    if (pathname.startsWith('/proxy-api/comic/')) {
      const pathWord = pathname.replace('/proxy-api/comic/', '').split('/')[0];
      const { status, html } = await fetchHtmlPage(
        `/comic/${encodeURIComponent(pathWord)}`,
        ctx.token,
        ctx.clientIp
      );

      if (status === 404) {
        return json({ code: 404, message: '漫画不存在或已下架', results: null }, 404);
      }
      if (status >= 400) {
        return json({ code: 502, message: '上游返回异常，请稍后重试', results: null }, 502);
      }

      const detail = parseComicDetail(html, pathWord);
      if (!detail.cover && !detail.comic_id) {
        return json({ code: 502, message: '上游返回异常页面，请稍后重试', results: null }, 502);
      }
      return ok(detail, 300, ctx, key, store);
    }

    /* ------------------------- /proxy-api/comics ------------------------ */
    if (pathname === '/proxy-api/comics') {
      const page = await fetchUpstreamHtml(`/comics${search}`, ctx);
      if ('error' in page) return page.error;
      return ok(parseComicsList(page.html), 180, ctx, key, store);
    }

    /* -------------------------- /proxy-api/rank ------------------------- */
    if (pathname === '/proxy-api/rank') {
      const page = await fetchUpstreamHtml(`/rank${search || '?type=male&table=day'}`, ctx);
      if ('error' in page) return page.error;
      const list = parseRank(page.html);
      if (list.length === 0) {
        return json({ code: 502, message: '排行榜数据暂不可用，请稍后重试', results: null }, 502);
      }
      return ok({ list }, 180, ctx, key, store);
    }

    /* -------------------------- /proxy-api/home ------------------------- */
    if (pathname === '/proxy-api/home') {
      const page = await fetchUpstreamHtml('/', ctx);
      if ('error' in page) return page.error;
      const home = parseHome(page.html);
      if (
        home.banners.length === 0 &&
        home.quickRank.length === 0 &&
        home.recommend.length === 0 &&
        home.hot.length === 0 &&
        home.newest.length === 0 &&
        !home.rankings.day.man.top1 &&
        !home.rankings.day.woman.top1
      ) {
        return json({ code: 502, message: '首页数据暂不可用，请稍后重试', results: null }, 502);
      }
      return ok(home, 300, ctx, key, store);
    }

    /* ------------------------- /proxy-api/filter ------------------------ */
    if (pathname === '/proxy-api/filter') {
      const page = await fetchUpstreamHtml('/filter', ctx);
      if ('error' in page) return page.error;
      const filter = parseFilter(page.html);
      if (filter.allTags.length === 0 && filter.groups.length === 0) {
        return json({ code: 502, message: '分类数据暂不可用，请稍后重试', results: null }, 502);
      }
      return ok(filter, 3600, ctx, key, store);
    }

    /* ------------------------ /proxy-api/recommend ---------------------- */
    if (pathname === '/proxy-api/recommend') {
      const page = await fetchUpstreamHtml(`/recommend${search || '?offset=0&limit=60'}`, ctx);
      if ('error' in page) return page.error;
      return ok(parseComicGrid(page.html, /<div class="col-auto exemptComic_Item">/), 300, ctx, key, store);
    }

    /* ------------------------- /proxy-api/newest ------------------------ */
    if (pathname === '/proxy-api/newest') {
      const page = await fetchUpstreamHtml(`/newest${search || '?offset=0&limit=60'}`, ctx);
      if ('error' in page) return page.error;
      return ok(parseComicGrid(page.html, /<div class="col-auto exemptComic_Item">/), 300, ctx, key, store);
    }

    /* -------------------------- /proxy-api/topic ----------------------- */
    if (pathname.startsWith('/proxy-api/topic/')) {
      const pathWord = pathname.replace('/proxy-api/topic/', '').split('/')[0];
      const page = await fetchUpstreamHtml(`/topic/${encodeURIComponent(pathWord)}`, ctx);
      if ('error' in page) return page.error;
      return ok(parseTopicDetail(page.html, pathWord), 600, ctx, key, store);
    }
    if (pathname === '/proxy-api/topic') {
      const page = await fetchUpstreamHtml('/topic', ctx);
      if ('error' in page) return page.error;
      return ok(parseTopicList(page.html), 600, ctx, key, store);
    }

    /* ------------------------- /proxy-api/author ------------------------ */
    if (pathname.startsWith('/proxy-api/author/')) {
      const pathWord = pathname
        .replace('/proxy-api/author/', '')
        .replace(/\/comics\/?$/, '')
        .split('/')[0];
      const page = await fetchUpstreamHtml(`/author/${encodeURIComponent(pathWord)}/comics`, ctx);
      if ('error' in page) return page.error;
      return ok(parseAuthor(page.html, pathWord), 600, ctx, key, store);
    }

    /* ------------------------- /proxy-api/roasts ------------------------ */
    if (pathname === '/proxy-api/roasts') {
      const chapterId = url.searchParams.get('chapter_id') || '';
      const offset = Number.parseInt(url.searchParams.get('offset') || '0', 10);
      const limit = Number.parseInt(url.searchParams.get('limit') || '50', 10);

      if (!chapterId) {
        return json({ code: 400, message: '缺少 chapter_id', results: { total: 0, list: [] } }, 400);
      }

      const fetchPage = async (off: number, lim: number) => {
        const { status, data } = await fetchJson<{
          code?: number;
          results?: { total: number; list: unknown[] };
        }>(
          `${API_HOST}/api/v3/roasts?chapter_id=${encodeURIComponent(
            chapterId
          )}&limit=${Math.min(lim, 20)}&offset=${off}&_update=true`,
          mobileHeaders(ctx.token, ctx.clientIp)
        );
        if (status !== 200 || !data || typeof data.code !== 'number') {
          return null;
        }
        return data.results ?? { total: 0, list: [] };
      };

      const first = await fetchPage(offset, limit);
      if (!first) {
        return passBody(
          JSON.stringify({ code: 502, message: '上游返回异常', results: { total: 0, list: [] } }),
          60,
          ctx,
          key,
          store,
          502
        );
      }
      const total = first.total || 0;
      const merged = [...(first.list || [])];

      if (limit > 20 && total > offset + merged.length) {
        const remaining = Math.min(limit, total - offset) - merged.length;
        const batches = Math.ceil(remaining / 20);
        const tasks: Array<Promise<{ total: number; list: unknown[] } | null>> = [];
        for (let b = 1; b <= batches; b += 1) {
          const nextOffset = offset + b * 20;
          if (nextOffset < total) tasks.push(fetchPage(nextOffset, 20));
        }
        const extra = await Promise.all(tasks);
        for (const page of extra) {
          if (page) merged.push(...(page.list || []));
        }
      }

      return ok({ total, list: merged.slice(0, limit) }, 60, ctx, key, store);
    }

    /* ------------------------ /proxy-api/comments ----------------------- */
    if (pathname === '/proxy-api/comments') {
      const comicId = url.searchParams.get('comic_id') || '';
      const offset = url.searchParams.get('offset') || '0';
      const limit = url.searchParams.get('limit') || '20';
      const ordering = url.searchParams.get('ordering') || '-datetime_created';

      if (!comicId) {
        return json({ code: 400, message: '缺少 comic_id', results: { total: 0, list: [] } }, 400);
      }

      const { status, data } = await fetchJson<{ code?: number } | null>(
        `${API_HOST}/api/v3/comments?comic_id=${encodeURIComponent(
          comicId
        )}&limit=${limit}&offset=${offset}&ordering=${encodeURIComponent(ordering)}&_update=true`,
        mobileHeaders(ctx.token, ctx.clientIp)
      );

      if (status !== 200 || !data || typeof data.code !== 'number') {
        return passBody(
          JSON.stringify({ code: 502, message: '上游返回异常', results: null }),
          60,
          ctx,
          key,
          store,
          502
        );
      }

      return passBody(JSON.stringify(data), 60, ctx, key, store);
    }

    /* -------------------- /proxy-api/member/comment --------------------- */
    if (pathname === '/proxy-api/member/comment' && request.method === 'POST') {
      const payload = await request.text();
      const res = await fetch(`${API_HOST}/api/v3/member/comment`, {
        method: 'POST',
        headers: {
          ...mobileHeaders(ctx.token, ctx.clientIp),
          'Content-Type': 'application/json'
        },
        body: payload,
        signal: AbortSignal.timeout(10_000)
      });
      const text = await res.text();
      let parsed: { code?: unknown; message?: unknown } | null = null;
      try {
        parsed = JSON.parse(text);
      } catch {
        // Non-JSON HTML error page
      }
      if (res.status !== 200 || !parsed || typeof parsed.code !== 'number') {
        const status = res.status >= 400 && res.status < 600 ? res.status : 502;
        const message =
          parsed && typeof parsed.message === 'string'
            ? parsed.message
            : '上游评论服务暂时不可用，请稍后重试';
        return json({ code: status, message, results: null }, status);
      }
      return new Response(text, {
        status: 200,
        headers: JSON_HEADERS
      });
    }

    /* ---------------------- /proxy-api/comic2/:path/query --------------- */
    if (pathname.startsWith('/proxy-api/comic2/') && pathname.endsWith('/query')) {
      const pathWord = pathname.replace('/proxy-api/comic2/', '').replace('/query', '').split('/')[0];
      // Strictly account-scoped: never borrow the shared server token.
      const { status, data } = await fetchJson<{ code?: number } | null>(
        `${API_HOST}/api/v3/comic2/${encodeURIComponent(pathWord)}/query?platform=3`,
        mobileHeaders(ctx.shared ? '' : ctx.token, ctx.clientIp)
      );

      const failed = status !== 200 || !data || typeof data.code !== 'number';
      const body = JSON.stringify(
        failed ? { code: 502, message: '上游返回异常', results: null } : data
      );
      return new Response(body, {
        status: failed ? 502 : 200,
        headers: { ...JSON_HEADERS, 'Cache-Control': 'private, no-store' }
      });
    }

    return null;
  } catch (err) {
    console.error(
      JSON.stringify({
        level: 'error',
        event: 'proxy_error',
        pathname,
        message: err instanceof Error ? err.message : String(err)
      })
    );
    return json(
      { code: 502, message: err instanceof Error ? err.message : '上游请求失败', results: null },
      502
    );
  }
}
