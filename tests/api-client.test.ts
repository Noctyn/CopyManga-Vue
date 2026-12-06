import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  accountScope,
  ApiError,
  clearClientCache,
  describeApiError,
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
});
