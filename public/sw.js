// Confeita minimal PWA service worker — network-first passthrough (no stale dev caches)
self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  // Pass through directly to network so live Firebase and Vite assets stay fresh
  event.respondWith(
    fetch(event.request).catch(() => caches.match(event.request))
  );
});
