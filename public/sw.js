/* CopyManga Vue service worker — app shell offline + hashed asset caching.
   API responses are NEVER cached (they carry user tokens). */

const VERSION = 'copymanga-vue-v1';
const SHELL = `${VERSION}-shell`;
const ASSETS = `${VERSION}-assets`;
const COVERS = 'copymanga-vue-covers-v1';
const APP_PREFIX = 'copymanga-vue-';
const OWN_CACHES = new Set([SHELL, ASSETS, COVERS]);
const SHELL_URLS = ['/', '/index.html', '/manifest.webmanifest', '/favicon.svg'];

const API_PREFIXES = ['/api/', '/proxy-api/', '/comicdetail/'];
const BRAND_ASSETS = ['/favicon.svg', '/manifest.webmanifest'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll(SHELL_URLS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith(APP_PREFIX) && !OWN_CACHES.has(key))
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimCache(name, limit) {
  const cache = await caches.open(name);
  const keys = await cache.keys();
  const stale = keys.slice(0, Math.max(0, keys.length - limit));
  await Promise.all(stale.map((key) => cache.delete(key)));
}

async function cacheFirst(request, name, limit) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) {
    cache.put(request, hit.clone()).catch(() => undefined);
    return hit;
  }

  const response = await fetch(request);
  if (response.ok || response.type === 'opaque') {
    await cache.put(request, response.clone());
    try {
      await trimCache(name, limit);
    } catch {
      // Ignore best-effort eviction errors
    }
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  if (API_PREFIXES.some((prefix) => url.pathname.startsWith(prefix))) return;

  if (url.origin !== self.location.origin) {
    if (request.destination === 'image' && /mangafunb\.fun|mangacopy\.com/.test(url.hostname)) {
      event.respondWith(cacheFirst(request, COVERS, 80));
    }
    return;
  }

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL).then((cache) => cache.put('/index.html', copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match('/index.html'))
    );
    return;
  }

  if (BRAND_ASSETS.includes(url.pathname)) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            caches.open(SHELL).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(() => caches.match(url.pathname))
    );
    return;
  }

  if (url.pathname.startsWith('/assets/')) {
    event.respondWith(cacheFirst(request, ASSETS, 200));
    return;
  }

  event.respondWith(caches.match(request).then((hit) => hit || fetch(request)));
});
