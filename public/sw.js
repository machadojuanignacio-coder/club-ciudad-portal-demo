const VERSION = 'ccba-portal-v7';
const SHELL = [
  './', './index.html', './styles.css', './app.js', './views.js', './domain.js', './data.js', './ui.js', './treasury.js',
  './manifest.webmanifest', './assets/escudo-ccba.png', './assets/icon-192.png',
  './assets/icon-512.png', './assets/maskable-512.png'
].map(path => new URL(path, self.registration.scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(VERSION).then(cache => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('ccba-portal-') && key !== VERSION) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const {request} = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  if (request.mode === 'navigate' && request.url.startsWith(self.registration.scope)) {
    event.respondWith(fetch(request).catch(() => caches.open(VERSION).then(cache => cache.match(SHELL[1]))));
    return;
  }
  if (SHELL.includes(request.url)) {
    event.respondWith(caches.open(VERSION).then(cache => cache.match(request)).then(hit => hit || fetch(request)));
  }
});
