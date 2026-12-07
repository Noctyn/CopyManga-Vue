import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  accountScope,
  ApiError,
  clearClientCache,
  describeApiError,
  fetchComicChapters,
  fetchComicDetail
} from '@/services/api';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  localStorage.clear();
  clearClientCache();
});

describe('API client transport, coalescing, and account isolation', () => {
  it('computes distinct non-reversible account scopes', () => {
    expect(accountScope('')).toBe('guest');
    const s1 = accountScope('token-alpha-123');
    const s2 = accountScope('token-beta-456');
    expect(s1).not.toBe(s2);
    expect(s1).not.toContain('token-alpha');
  });

  it('coalesces concurrent GET requests and isolates cache across accounts', async () => {
    const fetchMock = vi.fn().mockImplementation(async () =>
      new Response(
        JSON.stringify({
          code: 200,
          message: 'ok',
          results: { path_word: 'demo', name: 'Demo' }
        }),
        { status: 200 }
      )
    );
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    const [a, b] = await Promise.all([fetchComicDetail('demo'), fetchComicDetail('demo')]);
    expect(a.name).toBe('Demo');
    expect(b.name).toBe('Demo');
    expect(fetchMock).toHaveBeenCalledTimes(1);

    // Switching account must not reuse the guest cache bucket
    localStorage.setItem('copymanga_vue_auth', JSON.stringify({ token: 'user-xyz', user: null }));
    await fetchComicDetail('demo');
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it('maps ApiError statuses to actionable user messages', () => {
    expect(describeApiError(new ApiError('请求超时，请检查网络后重试', 0))).toContain('请求超时');
    expect(describeApiError(new ApiError('Rate limited', 429))).toContain('过于频繁');
    expect(describeApiError(new ApiError('Bad gateway', 502))).toContain('暂时不可用');
    expect(describeApiError(new ApiError('网络连接异常', 0))).toContain('网络连接异常');
  });

  it('rejects empty chapter catalogs without caching and allows retry to succeed', async () => {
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
      results: await enc({
        build: { path_word: 'demo', type: [{ id: 1, name: '话' }] },
        groups: { default: { path_word: 'default', count: 0, chapters: [] } }
      })
    });
    const validPayload = JSON.stringify({
      code: 200,
      results: await enc({
        build: { path_word: 'demo', type: [{ id: 1, name: '话' }] },
        groups: {
          default: {
            path_word: 'default',
            count: 1,
            chapters: [{ id: 'ch1', name: '第1话', type: 1 }]
          }
        }
      })
    });

    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(emptyPayload, { status: 200 }))
      .mockResolvedValueOnce(new Response(validPayload, { status: 200 }));
    globalThis.fetch = fetchMock as unknown as typeof fetch;

    await expect(fetchComicChapters('demo')).rejects.toMatchObject({ status: 502 });

    const retryCatalog = await fetchComicChapters('demo');
    expect(retryCatalog.groups.default?.chapters).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);

    // Non-empty catalog is cached for subsequent reads
    const cachedCatalog = await fetchComicChapters('demo');
    expect(cachedCatalog.groups.default?.chapters).toHaveLength(1);
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });
});
