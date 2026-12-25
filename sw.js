const CACHE_NAME = 'qing-ledger-cache-v28';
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
    caches.open(CACHE_NAME).then((cache) =>
      Promise.all(
        CORE_ASSETS.map((asset) =>
          fetch(new Request(asset, { cache: 'reload' }))
            .then((res) => {
              if (res && res.ok) return cache.put(asset, res);
              return null;
            })
            .catch(() => null)
        )
      )
    )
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

function fetchWithTimeout(url, timeoutMs) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), timeoutMs);
    fetch(new Request(url, { cache: 'no-cache' }))
      .then((res) => {
        clearTimeout(timer);
        resolve(res);
      })
      .catch((err) => {
        clearTimeout(timer);
        reject(err);
      });
  });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.searchParams.has('ts')) return;

  const isNavigate = request.mode === 'navigate';
  const cacheKey = isNavigate ? './index.html' : request;
  const fetchUrl = isNavigate ? './index.html' : request.url;

  // Network-First (2.5s timeout) with instant Cache Fallback when offline or slow:
  // Always serves the newest deployed version when online, and opens offline seamlessly.
  event.respondWith(
    fetchWithTimeout(fetchUrl, 2500)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(cacheKey, copy));
          return response;
        }
        return caches.match(cacheKey, { ignoreSearch: true }).then((c) => c || response);
      })
      .catch(() =>
        caches.match(cacheKey, { ignoreSearch: true }).then((cached) => {
          if (cached) return cached;
          if (isNavigate) {
            return new Response('目前離線，請先連網開啟一次以完成離線快取。', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            });
          }
          return Response.error();
        })
      )
  );
});
