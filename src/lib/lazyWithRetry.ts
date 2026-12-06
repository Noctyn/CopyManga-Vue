const RELOAD_KEY = 'copymanga_vue_chunk_reload';

function isChunkError(err: unknown): boolean {
  if (!(err instanceof Error)) return false;
  return (
    err.name === 'ChunkLoadError' ||
    /Failed to fetch dynamically imported module|Importing a module script failed|error loading dynamically imported module/i.test(
      err.message
    )
  );
}

/**
 * Wrap route dynamic imports so a stale hashed chunk after a deploy clears
 * Service Worker caches and reloads once instead of trapping the user.
 */
export function lazyWithRetry<T>(loader: () => Promise<T>): () => Promise<T> {
  return async () => {
    try {
      const mod = await loader();
      sessionStorage.removeItem(RELOAD_KEY);
      return mod;
    } catch (err) {
      if (isChunkError(err) && !sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1');
        if (typeof caches !== 'undefined') {
          const keys = await caches.keys().catch(() => []);
          await Promise.all(keys.map((k) => caches.delete(k).catch(() => false)));
        }
        window.location.reload();
        return new Promise<T>(() => undefined);
      }
      throw err;
    }
  };
}
