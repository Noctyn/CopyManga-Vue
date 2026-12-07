import { afterEach, describe, expect, it, vi } from 'vitest';
import { createMemoryCache } from '../server/cache.ts';
import { allowRequest, resetRateLimiter } from '../server/rate-limit.ts';
import { handleProxy } from '../server/router.ts';
import worker from '../server/worker.ts';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  resetRateLimiter();
});

describe('Cloudflare Worker proxy & security guards', () => {
  it('does not cache 404 comic detail responses', async () => {
    const cache = createMemoryCache();
    const fetchMock = vi
      .fn()
      .mockImplementation(async () => new Response('Not found', { status: 404 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res1 = await handleProxy(new Request('https://example.com/proxy-api/comic/missing'), {
      token: 'server-tok',
      shared: true,
      cache
    });
    expect(res1?.status).toBe(404);

    const res2 = await handleProxy(new Request('https://example.com/proxy-api/comic/missing'), {
      token: 'server-tok',
      shared: true,
      cache
    });
    expect(res2?.status).toBe(404);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never caches empty chapter catalogs and retries with fallbackToken', async () => {
    const cache = createMemoryCache();
    // Create valid AES payload with 0 chapters, then one with 1 chapter
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode('0p0zzpvv.nmn.oop'),
      { name: 'AES-CBC' },
      false,
      ['encrypt']
    );
    const enc = async (obj: unknown) => {
      const iv = '1234567890abcdef';
      const buf = await crypto.subtle.encrypt(
        { name: 'AES-CBC', iv: new TextEncoder().encode(iv) },
        key,
        new TextEncoder().encode(JSON.stringify(obj))
      );
      return (
        iv +
        Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      );
    };

    const emptyPayload = JSON.stringify({ code: 200, results: await enc({ groups: {} }) });
    const fullPayload = JSON.stringify({
      code: 200,
      results: await enc({ groups: { default: { chapters: [{ id: 'c1', name: '1话' }] } } })
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(emptyPayload, { status: 200 }))
      .mockResolvedValueOnce(new Response(fullPayload, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await handleProxy(new Request('https://example.com/comicdetail/demo/chapters'), {
      token: 'user-limited-tok',
      fallbackToken: 'server-fallback-tok',
      shared: false,
      cache
    });

    expect(res?.status).toBe(200);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    expect(await res?.text()).toBe(fullPayload);
  });

  it('retries anonymously for logged-in users without fallbackToken and reuses shared cache', async () => {
    const cache = createMemoryCache();
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode('0p0zzpvv.nmn.oop'),
      { name: 'AES-CBC' },
      false,
      ['encrypt']
    );
    const enc = async (obj: unknown) => {
      const iv = '1234567890abcdef';
      const buf = await crypto.subtle.encrypt(
        { name: 'AES-CBC', iv: new TextEncoder().encode(iv) },
        key,
        new TextEncoder().encode(JSON.stringify(obj))
      );
      return (
        iv +
        Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
      );
    };

    const emptyPayload = JSON.stringify({
      code: 200,
      results: await enc({ groups: { default: { count: 0, chapters: [] } } })
    });
    const fullPayload = JSON.stringify({
      code: 200,
      results: await enc({ groups: { default: { count: 1, chapters: [{ id: 'c1', name: '1话' }] } } })
    });

    const fetchMock = vi
      .fn()
      .mockImplementationOnce(async (_url, init) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        expect(headers.Authorization).toBe('Token user-tok');
        return new Response(emptyPayload, { status: 200 });
      })
      .mockImplementationOnce(async (_url, init) => {
        const headers = (init?.headers ?? {}) as Record<string, string>;
        expect(headers.Authorization).toBeUndefined();
        return new Response(fullPayload, { status: 200 });
      });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res1 = await handleProxy(new Request('https://example.com/comicdetail/demo/chapters'), {
      token: 'user-tok',
      shared: false,
      cache
    });
    expect(res1?.status).toBe(200);
    expect(await res1?.text()).toBe(fullPayload);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    const res2 = await handleProxy(new Request('https://example.com/comicdetail/demo/chapters'), {
      token: 'another-user-tok',
      shared: false,
      cache
    });
    expect(res2?.status).toBe(200);
    expect(await res2?.text()).toBe(fullPayload);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('returns 502 and skips cache when all chapter attempts return 0 chapters for logged-in user', async () => {
    const cache = createMemoryCache();
    const key = await crypto.subtle.importKey(
      'raw',
      new TextEncoder().encode('0p0zzpvv.nmn.oop'),
      { name: 'AES-CBC' },
      false,
      ['encrypt']
    );
    const iv = '1234567890abcdef';
    const buf = await crypto.subtle.encrypt(
      { name: 'AES-CBC', iv: new TextEncoder().encode(iv) },
      key,
      new TextEncoder().encode(JSON.stringify({ groups: { default: { count: 0, chapters: [] } } }))
    );
    const emptyPayload = JSON.stringify({
      code: 200,
      results:
        iv +
        Array.from(new Uint8Array(buf))
          .map((b) => b.toString(16).padStart(2, '0'))
          .join('')
    });

    const fetchMock = vi.fn().mockImplementation(async () => new Response(emptyPayload, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await handleProxy(new Request('https://example.com/comicdetail/demo/chapters'), {
      token: 'user-tok',
      shared: false,
      cache
    });
    expect(res?.status).toBe(502);
    expect(await cache.get('/comicdetail/demo/chapters:shared')).toBeNull();
  });

  it('never caches or borrows server token for account-scoped comic2 query', async () => {
    const cache = createMemoryCache();
    const fetchMock = vi.fn().mockImplementation(async (_url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
      return new Response(JSON.stringify({ code: 200, results: { browse: null, collect: null } }), {
        status: 200
      });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await handleProxy(new Request('https://example.com/proxy-api/comic2/demo/query'), {
      token: 'server-tok',
      fallbackToken: 'server-tok',
      shared: true,
      cache
    });

    expect(res?.status).toBe(200);
    expect(res?.headers.get('cache-control')).toBe('private, no-store');

    await handleProxy(new Request('https://example.com/proxy-api/comic2/demo/query'), {
      token: 'server-tok',
      fallbackToken: 'server-tok',
      shared: true,
      cache
    });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('never attaches server token on /api/* passthrough', async () => {
    const cache = createMemoryCache();
    const fetchMock = vi.fn().mockImplementation(async (_url, init) => {
      const headers = (init?.headers ?? {}) as Record<string, string>;
      expect(headers.Authorization).toBeUndefined();
      return new Response(JSON.stringify({ code: 200, results: {} }), { status: 200 });
    });
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const res = await handleProxy(new Request('https://example.com/api/v3/member/info'), {
      token: 'server-tok',
      shared: true,
      cache
    });
    expect(res?.status).toBe(200);
    expect(res?.headers.get('cache-control')).toBe('private, no-store');
  });

  it('enforces per-isolate rate limiter and returns 404 for stale /assets/* HTML fallbacks', async () => {
    expect(allowRequest('1.2.3.4:proxy', 2, 60_000)).toBe(true);
    expect(allowRequest('1.2.3.4:proxy', 2, 60_000)).toBe(true);
    expect(allowRequest('1.2.3.4:proxy', 2, 60_000)).toBe(false);

    const mockEnv = {
      ASSETS: {
        fetch: vi
          .fn()
          .mockResolvedValue(new Response('<html>SPA</html>', { headers: { 'content-type': 'text/html' } }))
      }
    } as unknown as Parameters<typeof worker.fetch>[1];

    const assetRes = await worker.fetch(
      new Request('https://example.com/assets/old-chunk.js'),
      mockEnv,
      { waitUntil: vi.fn(), passThroughOnException: vi.fn() } as unknown as ExecutionContext
    );
    expect(assetRes.status).toBe(404);
  });
});
