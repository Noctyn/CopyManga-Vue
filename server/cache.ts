/**
 * Per-context cache abstraction.
 * No mutable module-level activeStore so concurrent Workers requests never interfere.
 */

export interface CacheStore {
  get(key: string): Promise<string | null>;
  set(key: string, value: string, ttlSeconds: number): Promise<void>;
}

interface Entry {
  value: string;
  expiresAt: number;
}

export function createMemoryCache(maxEntries = 300): CacheStore {
  const map = new Map<string, Entry>();

  return {
    async get(key) {
      const entry = map.get(key);
      if (!entry) return null;
      if (Date.now() > entry.expiresAt) {
        map.delete(key);
        return null;
      }
      return entry.value;
    },
    async set(key, value, ttlSeconds) {
      map.delete(key);
      if (map.size >= maxEntries) {
        const oldest = map.keys().next().value;
        if (oldest !== undefined) map.delete(oldest);
      }
      map.set(key, { value, expiresAt: Date.now() + ttlSeconds * 1000 });
    }
  };
}
