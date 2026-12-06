/**
 * Best-effort per-isolate rate limiting.
 * Workers isolates are short-lived, so this is a lightweight guard against bursts.
 */

const WINDOW_MS = 60_000;
const MAX_REQUESTS = 120;

interface Bucket {
  count: number;
  resetAt: number;
}

const buckets = new Map<string, Bucket>();

export function allowRequest(key: string, limit = MAX_REQUESTS, windowMs = WINDOW_MS): boolean {
  const now = Date.now();
  const bucket = buckets.get(key);

  if (!bucket || now >= bucket.resetAt) {
    buckets.set(key, { count: 1, resetAt: now + windowMs });

    if (buckets.size > 5_000) {
      for (const [staleKey, stale] of buckets) {
        if (now >= stale.resetAt) buckets.delete(staleKey);
      }
    }
    return true;
  }

  bucket.count += 1;
  return bucket.count <= limit;
}

/** Exposed for unit tests. */
export function resetRateLimiter(): void {
  buckets.clear();
}
