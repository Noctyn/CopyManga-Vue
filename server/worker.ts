/**
 * Cloudflare Workers entry: Workers Static Assets + CopyManga edge proxy.
 */

import { createEdgeCache } from './edge-cache.ts';
import { allowRequest } from './rate-limit.ts';
import { handleProxy } from './router.ts';

const PROXY_PREFIXES = ['/api/', '/proxy-api/', '/comicdetail/'];

export interface WorkerEnv extends Env {
  COPYMANGA_TOKEN?: string;
}

type CfRequest = Request & { cf?: { ip?: string } };

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    // Stale hashed chunks must return a real 404 rather than SPA index.html.
    if (url.pathname.startsWith('/assets/')) {
      const asset = await env.ASSETS.fetch(request);
      const contentType = asset.headers.get('content-type') ?? '';
      if (contentType.includes('text/html')) {
        return new Response('Asset not found (stale build)', {
          status: 404,
          headers: { 'Cache-Control': 'no-store' }
        });
      }
      return asset;
    }

    const isProxy = PROXY_PREFIXES.some((prefix) => url.pathname.startsWith(prefix));
    if (!isProxy) return env.ASSETS.fetch(request);

    const clientIp =
      request.headers.get('cf-connecting-ip') ||
      (request as CfRequest).cf?.ip ||
      'unknown';
    const scope = url.pathname.startsWith('/api/') ? 'api' : 'proxy';

    if (!allowRequest(`${clientIp}:${scope}`)) {
      return new Response(
        JSON.stringify({ code: 429, message: '请求过于频繁，请稍后再试', results: null }),
        {
          status: 429,
          headers: {
            'Content-Type': 'application/json; charset=utf-8',
            'Retry-After': '60',
            'Cache-Control': 'no-store'
          }
        }
      );
    }

    const incomingAuth = request.headers.get('authorization')?.replace(/^Token\s+/i, '') ?? '';
    const serverToken = env.COPYMANGA_TOKEN ?? '';

    const response = await handleProxy(request, {
      token: incomingAuth || serverToken,
      fallbackToken: serverToken,
      shared: !incomingAuth || incomingAuth === serverToken,
      clientIp: clientIp !== 'unknown' ? clientIp : undefined,
      cache: createEdgeCache(url.origin, ctx)
    });

    if (response) return response;

    return new Response(JSON.stringify({ code: 404, message: '未知接口', results: null }), {
      status: 404,
      headers: { 'Content-Type': 'application/json; charset=utf-8' }
    });
  }
} satisfies ExportedHandler<WorkerEnv>;
