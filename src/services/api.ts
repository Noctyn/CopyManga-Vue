import { decryptAES } from './crypto';
import type {
  ApiResponse,
  UserProfile,
  BookshelfResponse,
  SearchResponse,
  ComicDetail,
  ChaptersCatalog,
  ChapterImage,
  ComicItem,
  RankItem,
  HomeData,
  FilterData,
  CloudHistoryResponse,
  TopicItem,
  TopicDetail,
  UserUpdateInfoResponse,
  UserEditPayload,
  AuthorComicsResponse,
  RoastsResponse,
  CommentsResponse,
  ComicCloudQueryResponse
} from './types';

function getStoredToken(): string {
  try {
    const raw = localStorage.getItem('copymanga_vue_auth');
    if (raw) {
      const parsed = JSON.parse(raw) as { token?: string; state?: { token?: string } };
      if (parsed.token) return parsed.token;
      if (parsed.state?.token) return parsed.state.token;
    }
  } catch {
    // Ignore storage parse error
  }
  return '';
}

/**
 * Stable, non-reversible account scope for the client memory cache.
 * Two FNV-1a seeds keep collisions negligible without exposing raw tokens.
 */
export function accountScope(token: string): string {
  if (!token) return 'guest';
  let a = 0x811c9dc5;
  let b = 0x9e3779b9;
  for (let i = 0; i < token.length; i += 1) {
    const c = token.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x01000193) >>> 0;
  }
  return `u${a.toString(36)}${b.toString(36)}`;
}

interface ClientCacheEntry<T> {
  data: T;
  expiresAt: number;
}
const clientMemoryCache = new Map<string, ClientCacheEntry<unknown>>();
const MAX_CLIENT_CACHE_ENTRIES = 300;

export function clearClientCache(): void {
  clientMemoryCache.clear();
  prefetchedDetails.clear();
}

function getClientCache<T>(key: string): T | null {
  const entry = clientMemoryCache.get(key);
  if (!entry) return null;
  if (Date.now() > entry.expiresAt) {
    clientMemoryCache.delete(key);
    return null;
  }
  clientMemoryCache.delete(key);
  clientMemoryCache.set(key, entry);
  return entry.data as T;
}

function setClientCache<T>(key: string, data: T, ttlSeconds: number): void {
  clientMemoryCache.delete(key);
  if (clientMemoryCache.size >= MAX_CLIENT_CACHE_ENTRIES) {
    const oldest = clientMemoryCache.keys().next().value;
    if (oldest !== undefined) clientMemoryCache.delete(oldest);
  }
  clientMemoryCache.set(key, { data, expiresAt: Date.now() + ttlSeconds * 1000 });
}

async function mapPooled<T, R>(
  items: T[],
  concurrency: number,
  worker: (item: T) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let cursor = 0;
  const runners = Array.from({ length: Math.min(concurrency, items.length) }, async () => {
    while (cursor < items.length) {
      const index = cursor++;
      results[index] = await worker(items[index]);
    }
  });
  await Promise.all(runners);
  return results;
}

export class ApiError extends Error {
  readonly status: number;
  readonly code?: number;

  constructor(message: string, status: number, code?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.code = code;
  }

  get isTimeout(): boolean {
    return this.status === 0 && this.message.includes('超时');
  }

  get isNetwork(): boolean {
    return this.status === 0;
  }
}

export function describeApiError(err: unknown, fallback = '加载失败，请稍后重试'): string {
  if (typeof navigator !== 'undefined' && navigator.onLine === false) {
    return '当前处于离线状态，请连接网络后点击「重试」';
  }
  if (err instanceof ApiError) {
    if (err.isTimeout) return '请求超时，请检查网络后点击「重试」';
    if (err.status === 429) return '请求过于频繁，请稍后再试';
    if (err.status >= 500) {
      return /[^\x20-\x7E]/.test(err.message)
        ? err.message
        : '服务暂时不可用，请稍后点击「重试」';
    }
    if (err.isNetwork) return '网络连接异常，请检查网络后点击「重试」';
    return err.message || fallback;
  }
  if (err instanceof Error && err.message) return err.message;
  return fallback;
}

const inflightReads = new Map<string, Promise<unknown>>();
const REQUEST_TIMEOUT_MS = 15_000;

function toApiError(err: unknown): ApiError {
  if (err instanceof ApiError) return err;
  if (err instanceof DOMException && err.name === 'AbortError') {
    return new ApiError('请求超时，请检查网络后重试', 0);
  }
  return new ApiError(err instanceof Error ? err.message : '网络异常', 0);
}

export async function requestRaw(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<Response> {
  const { timeoutMs = REQUEST_TIMEOUT_MS, ...rest } = init;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    return await fetch(path, { ...rest, signal: controller.signal });
  } catch (err) {
    throw toApiError(err);
  } finally {
    clearTimeout(timer);
  }
}

async function request<T>(
  path: string,
  init: RequestInit & { timeoutMs?: number } = {}
): Promise<T> {
  const method = (init.method ?? 'GET').toUpperCase();
  const auth = (init.headers as Record<string, string> | undefined)?.Authorization ?? '';
  const key = `${method} ${path} ${accountScope(auth.replace(/^Token\s+/i, '') || getStoredToken())}`;
  const coalesce = method === 'GET';

  if (coalesce) {
    const existing = inflightReads.get(key);
    if (existing) return existing as Promise<T>;
  }

  const task = (async () => {
    try {
      const res = await requestRaw(path, init);
      if (!res.ok) {
        const failure = (await res.json().catch(() => null)) as {
          code?: number;
          message?: string;
        } | null;
        throw new ApiError(failure?.message || `HTTP ${res.status}`, res.status, failure?.code);
      }
      const json = (await res.json()) as { code?: number; message?: string; results: T };
      if (json.code !== undefined && json.code !== 200) {
        throw new ApiError(json.message || '请求失败', res.status, json.code);
      }
      return json.results;
    } catch (err) {
      throw toApiError(err);
    } finally {
      if (coalesce) inflightReads.delete(key);
    }
  })();

  if (coalesce) inflightReads.set(key, task);
  return task;
}

export async function fetchMemberInfo(token?: string): Promise<UserProfile> {
  const activeToken = token || getStoredToken();
  return request<UserProfile>('/api/v3/member/info', {
    headers: {
      Authorization: `Token ${activeToken}`,
      platform: '2'
    }
  });
}

export async function fetchBookshelf(
  offset = 0,
  limit = 12,
  token?: string
): Promise<BookshelfResponse> {
  const activeToken = token || getStoredToken();
  return request<BookshelfResponse>(
    `/api/v3/member/collect/comics?offset=${offset}&limit=${limit}&free_type=1`,
    {
      headers: {
        Authorization: `Token ${activeToken}`,
        platform: '2'
      }
    }
  );
}

export async function fetchCloudHistory(
  offset = 0,
  limit = 12,
  token?: string
): Promise<CloudHistoryResponse> {
  const activeToken = token || getStoredToken();
  return request<CloudHistoryResponse>(
    `/api/kb/web/browses?offset=${offset}&limit=${limit}`,
    {
      headers: {
        Authorization: `Token ${activeToken}`,
        platform: '2'
      }
    }
  );
}

interface FetchAllOptions {
  token?: string;
  pageSize?: number;
  maxPages?: number;
}

export async function fetchAllBookshelf({
  token,
  pageSize = 100,
  maxPages = 20
}: FetchAllOptions = {}): Promise<BookshelfResponse> {
  const first = await fetchBookshelf(0, pageSize, token);
  const total = Number(first.total) || first.list.length;
  if (total <= first.list.length || first.list.length < pageSize) return first;

  const pages = Math.min(maxPages, Math.ceil(total / pageSize));
  const rest = await mapPooled(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) => index),
    4,
    (index) => fetchBookshelf((index + 1) * pageSize, pageSize, token).catch(() => null)
  );

  return {
    ...first,
    list: [...first.list, ...rest.flatMap((page) => page?.list ?? [])]
  };
}

export async function fetchAllCloudHistory({
  token,
  pageSize = 50,
  maxPages = 20
}: FetchAllOptions = {}): Promise<CloudHistoryResponse> {
  const first = await fetchCloudHistory(0, pageSize, token);
  const total = Number(first.total) || first.list.length;
  if (total <= first.list.length || first.list.length < pageSize) return first;

  const pages = Math.min(maxPages, Math.ceil(total / pageSize));
  const rest = await mapPooled(
    Array.from({ length: Math.max(0, pages - 1) }, (_, index) => index),
    4,
    (index) => fetchCloudHistory((index + 1) * pageSize, pageSize, token).catch(() => null)
  );

  return {
    ...first,
    list: [...first.list, ...rest.flatMap((page) => page?.list ?? [])]
  };
}

export async function clearCloudHistory(token?: string): Promise<void> {
  const activeToken = token || getStoredToken();
  const res = await requestRaw('/api/kb/web/browses', {
    method: 'DELETE',
    headers: {
      Authorization: `Token ${activeToken}`,
      platform: '2'
    }
  });

  if (!res.ok) {
    throw new ApiError(`HTTP ${res.status}`, res.status);
  }
}

export async function toggleBookshelfCollect(
  comicId: string,
  isCollect: boolean,
  token?: string
): Promise<void> {
  const activeToken = token || getStoredToken();
  const body = new URLSearchParams();
  body.append('comic_id', comicId);
  body.append('is_collect', isCollect ? '1' : '0');

  const res = await requestRaw('/api/v2/web/collect', {
    method: 'POST',
    headers: {
      Authorization: `Token ${activeToken}`,
      'Content-Type': 'application/x-www-form-urlencoded',
      platform: '2'
    },
    body: body.toString()
  });

  if (!res.ok) {
    throw new ApiError(`HTTP ${res.status}`, res.status);
  }
}

export async function searchComics(
  query: string,
  qType = '',
  offset = 0,
  limit = 12
): Promise<SearchResponse> {
  const url = `/api/kb/web/searchcl/comics?offset=${offset}&platform=2&limit=${limit}&q=${encodeURIComponent(
    query
  )}&q_type=${encodeURIComponent(qType)}`;
  return request<SearchResponse>(url);
}

const prefetchedDetails = new Set<string>();
export function prefetchComicDetail(pathWord: string): void {
  if (!pathWord || prefetchedDetails.has(pathWord)) return;
  prefetchedDetails.add(pathWord);
  if (getClientCache<ComicDetail>(`detail:${pathWord}:${accountScope(getStoredToken())}`)) return;
  void fetchComicDetail(pathWord).catch(() => undefined);
}

export async function fetchComicDetail(pathWord: string): Promise<ComicDetail> {
  const cacheKey = `detail:${pathWord}:${accountScope(getStoredToken())}`;
  const cached = getClientCache<ComicDetail>(cacheKey);
  if (cached) return cached;

  const results = await request<ComicDetail>(`/proxy-api/comic/${encodeURIComponent(pathWord)}`);
  setClientCache(cacheKey, results, 300);
  return results;
}

export function countCatalogChapters(catalog: ChaptersCatalog | null | undefined): number {
  if (!catalog?.groups) return 0;
  return Object.values(catalog.groups).reduce(
    (sum, group) => sum + (group?.chapters?.length || 0),
    0
  );
}

export interface FetchChaptersOptions {
  token?: string;
  force?: boolean;
  dnt?: number;
}

export async function fetchComicChapters(
  pathWord: string,
  tokenOrOptions?: string | FetchChaptersOptions
): Promise<ChaptersCatalog> {
  const opts = typeof tokenOrOptions === 'string' ? { token: tokenOrOptions } : (tokenOrOptions ?? {});
  const activeToken = opts.token || getStoredToken();
  const force = opts.force ?? false;
  const dnt = opts.dnt ?? 9;
  const cacheKey = `chaps:${pathWord}:${accountScope(activeToken)}`;

  if (force) {
    clientMemoryCache.delete(cacheKey);
  } else {
    const cached = getClientCache<ChaptersCatalog>(cacheKey);
    if (cached) return cached;
  }

  const headers: Record<string, string> = {
    dnts: String(dnt),
    platform: '2'
  };
  if (activeToken) {
    headers['Authorization'] = `Token ${activeToken}`;
  }

  const payload = await request<string>(`/comicdetail/${encodeURIComponent(pathWord)}/chapters`, {
    headers,
    ...(force ? { cache: 'no-store' as RequestCache } : {})
  });
  const decrypted = await decryptAES<ChaptersCatalog>(payload);
  if (countCatalogChapters(decrypted) === 0) {
    throw new ApiError('章节目录暂不可用，请稍后重试', 502, 502);
  }
  setClientCache(cacheKey, decrypted, 300);
  return decrypted;
}

export async function fetchChapterImages(
  pathWord: string,
  chapterUuid: string,
  token?: string
): Promise<ChapterImage[]> {
  const activeToken = token || getStoredToken();
  const cacheKey = `imgs:${pathWord}:${chapterUuid}:${accountScope(activeToken)}`;
  const cached = getClientCache<ChapterImage[]>(cacheKey);
  if (cached) return cached;

  const headers: Record<string, string> = {};
  if (activeToken) {
    headers['Authorization'] = `Token ${activeToken}`;
  }

  const results = await request<ChapterImage[]>(
    `/proxy-api/chapter/${encodeURIComponent(pathWord)}/${encodeURIComponent(chapterUuid)}`,
    { headers }
  );
  setClientCache(cacheKey, results, 1800);
  return results;
}

export interface ComicsListParams {
  ordering?: string;
  theme?: string;
  region?: string;
  status?: string;
  offset?: number;
}

export async function fetchComicsList(
  params: ComicsListParams = {}
): Promise<{ list: ComicItem[]; total: number }> {
  const query = new URLSearchParams();
  if (params.ordering) query.append('ordering', params.ordering);
  if (params.theme) query.append('theme', params.theme);
  if (params.region) query.append('region', params.region);
  if (params.status) query.append('status', params.status);
  if (params.offset !== undefined) query.append('offset', params.offset.toString());

  const queryString = query.toString();
  const url = `/proxy-api/comics${queryString ? `?${queryString}` : ''}`;
  return request<{ list: ComicItem[]; total: number }>(url);
}

export async function fetchRankList(
  table = 'day',
  type = 'male'
): Promise<{ list: RankItem[] }> {
  return request<{ list: RankItem[] }>(
    `/proxy-api/rank?table=${encodeURIComponent(table)}&type=${encodeURIComponent(type)}`
  );
}

export async function fetchHomeData(): Promise<HomeData> {
  const cacheKey = `home:${accountScope(getStoredToken())}`;
  const cached = getClientCache<HomeData>(cacheKey);
  if (cached) return cached;

  const results = await request<HomeData>('/proxy-api/home');
  setClientCache(cacheKey, results, 45);
  return results;
}

export async function fetchFilterCategories(): Promise<FilterData> {
  const cacheKey = `filter:${accountScope(getStoredToken())}`;
  const cached = getClientCache<FilterData>(cacheKey);
  if (cached) return cached;

  const results = await request<FilterData>('/proxy-api/filter');
  setClientCache(cacheKey, results, 1800);
  return results;
}

export async function fetchRecommendComics(
  offset = 0,
  limit = 60
): Promise<{ list: ComicItem[]; total: number }> {
  return request<{ list: ComicItem[]; total: number }>(
    `/proxy-api/recommend?offset=${offset}&limit=${limit}`
  );
}

export async function fetchNewestComics(
  offset = 0,
  limit = 60
): Promise<{ list: ComicItem[]; total: number }> {
  return request<{ list: ComicItem[]; total: number }>(
    `/proxy-api/newest?offset=${offset}&limit=${limit}`
  );
}

export async function fetchTopicList(): Promise<{ list: TopicItem[] }> {
  const cacheKey = `topics:${accountScope(getStoredToken())}`;
  const cached = getClientCache<{ list: TopicItem[] }>(cacheKey);
  if (cached) return cached;

  const results = await request<{ list: TopicItem[] }>('/proxy-api/topic');
  setClientCache(cacheKey, results, 600);
  return results;
}

export async function fetchTopicDetail(pathWord: string): Promise<TopicDetail> {
  return request<TopicDetail>(`/proxy-api/topic/${encodeURIComponent(pathWord)}`);
}

export async function fetchUserUpdateInfo(token?: string): Promise<UserUpdateInfoResponse> {
  const activeToken = token || getStoredToken();
  return request<UserUpdateInfoResponse>('/api/v2/web/user/update/info', {
    headers: {
      Authorization: `Token ${activeToken}`,
      platform: '2'
    }
  });
}

export async function updateUserProfile(
  payload: UserEditPayload,
  token?: string
): Promise<void> {
  const activeToken = token || getStoredToken();
  const res = await requestRaw('/api/v2/web/me/edit', {
    method: 'POST',
    headers: {
      Authorization: `Token ${activeToken}`,
      'Content-Type': 'application/json',
      platform: '2'
    },
    body: JSON.stringify(payload)
  });

  if (!res.ok) {
    throw new ApiError(`HTTP ${res.status}`, res.status);
  }
}

export async function loginWithCredentials(
  username: string,
  password: string
): Promise<{ token: string; user?: UserProfile }> {
  const res = await requestRaw('/api/kb/web/login', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      platform: '2'
    },
    body: JSON.stringify({ username, password })
  });

  const json = (await res.json()) as ApiResponse<{ token?: string }>;
  if (json.code !== 200 || !json.results?.token) {
    throw new Error(json.message || '登录失败，请检查账号密码');
  }

  return { token: json.results.token };
}

export async function fetchAuthorComics(pathWord: string): Promise<AuthorComicsResponse> {
  return request<AuthorComicsResponse>(`/proxy-api/author/${encodeURIComponent(pathWord)}`);
}

export async function fetchChapterRoasts(
  chapterUuid: string,
  offset = 0,
  limit = 50
): Promise<RoastsResponse> {
  const cacheKey = `roasts:${chapterUuid}:${offset}:${limit}:${accountScope(getStoredToken())}`;
  const cached = getClientCache<RoastsResponse>(cacheKey);
  if (cached) return cached;

  const results = await request<RoastsResponse>(
    `/proxy-api/roasts?chapter_id=${encodeURIComponent(chapterUuid)}&offset=${offset}&limit=${limit}`
  );
  setClientCache(cacheKey, results, 60);
  return results;
}

export async function fetchComicComments(
  comicId: string,
  offset = 0,
  limit = 20,
  ordering = '-datetime_created'
): Promise<CommentsResponse> {
  const cacheKey = `comments:${comicId}:${offset}:${limit}:${ordering}:${accountScope(getStoredToken())}`;
  const cached = getClientCache<CommentsResponse>(cacheKey);
  if (cached) return cached;

  const results = await request<CommentsResponse>(
    `/proxy-api/comments?comic_id=${encodeURIComponent(comicId)}&offset=${offset}&limit=${limit}&ordering=${encodeURIComponent(ordering)}`
  );
  if (results) {
    setClientCache(cacheKey, results, 60);
    return results;
  }
  return { total: 0, list: [] };
}

export async function postComicComment(
  comicId: string,
  comment: string,
  parentId?: number | null,
  token?: string
): Promise<{ success: boolean; message?: string }> {
  const activeToken = token || getStoredToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json'
  };
  if (activeToken) {
    headers['Authorization'] = `Token ${activeToken}`;
  }

  const body: Record<string, unknown> = {
    comic_id: comicId,
    comment
  };
  if (parentId) {
    body.parent_id = parentId;
  }

  let res: Response;
  try {
    res = await requestRaw('/proxy-api/member/comment', {
      method: 'POST',
      headers,
      body: JSON.stringify(body)
    });
  } catch (err) {
    return { success: false, message: err instanceof ApiError ? err.message : '发送失败' };
  }

  const json = await res.json().catch(() => null);
  if (json && json.code === 200) {
    return { success: true };
  }
  return { success: false, message: json?.message || '发送失败' };
}

export async function fetchComicCloudQuery(
  pathWord: string,
  token?: string
): Promise<ComicCloudQueryResponse | null> {
  const activeToken = token || getStoredToken();
  if (!activeToken) return null;

  const cacheKey = `cloud_query:${pathWord}:${accountScope(activeToken)}`;
  const cached = getClientCache<ComicCloudQueryResponse>(cacheKey);
  if (cached) return cached;

  try {
    const results = await request<ComicCloudQueryResponse>(
      `/proxy-api/comic2/${encodeURIComponent(pathWord)}/query`,
      {
        headers: {
          Authorization: `Token ${activeToken}`
        }
      }
    );
    if (results) {
      setClientCache(cacheKey, results, 30);
      return results;
    }
  } catch {
    // Non-critical cloud progress query
  }
  return null;
}
