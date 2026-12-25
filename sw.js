const CACHE_NAME = 'qing-ledger-cache-v21';
const CORE_ASSETS = [
  './',
  './index.html',
  './styles.css',
  './app.js',
  './manifest.json',
  './icon.svg',
  './icon-192.png',
  './icon-512.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  const isNavigate = request.mode === 'navigate';
  const cacheKey = isNavigate ? './index.html' : request;

  // Stale-While-Revalidate: return cached instantly when available (works 100% offline),
  // and refresh cache in the background when online.
  const networkUpdate = fetch(request)
    .then((response) => {
      if (response && response.ok) {
        const copy = response.clone();
        return caches.open(CACHE_NAME)
          .then((cache) => cache.put(cacheKey, copy))
          .then(() => response);
      }
      return response;
    })
    .catch(() => null);

  event.waitUntil(networkUpdate);

  event.respondWith(
    caches.match(cacheKey, { ignoreSearch: true }).then((cached) => {
      if (cached) return cached;
      return networkUpdate.then((net) => {
        if (net) return net;
        if (isNavigate) {
          return new Response('目前離線，請先連網開啟一次以完成離線快取。', {
            status: 503,
            headers: { 'Content-Type': 'text/plain; charset=utf-8' }
          });
        }
        return Response.error();
      });
    })
  );
});
