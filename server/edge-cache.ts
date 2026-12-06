/** Request-scoped Cloudflare Cache API adapter (no mutable global origin state). */

import type { CacheStore } from './cache.ts';

function keyUrl(origin: string, key: string): string {
  return `${origin}/__cache/v2/${encodeURIComponent(key)}`;
}

/**
 * Creates a request-scoped Cache API store bound to `origin` and optional `ctx.waitUntil`.
 */
export function createEdgeCache(
  origin: string,
  ctx?: Pick<ExecutionContext, 'waitUntil'>
): CacheStore {
  const safeOrigin = origin || 'https://copymanga-vue.internal';

  return {
    async get(key) {
      try {
        const hit = await caches.default.match(new Request(keyUrl(safeOrigin, key)));
        return hit ? await hit.text() : null;
      } catch {
        return null;
      }
    },
    async set(key, value, ttlSeconds) {
      const write = caches.default
        .put(
          new Request(keyUrl(safeOrigin, key)),
          new Response(value, {
            headers: { 'Cache-Control': `public, max-age=${ttlSeconds}` }
          })
        )
        .catch(() => undefined);

      if (ctx) {
        ctx.waitUntil(write);
      } else {
        await write;
      }
    }
  };
}
