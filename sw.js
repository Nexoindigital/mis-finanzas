// Service worker: guarda la app en el dispositivo para que funcione sin internet.
// Al publicar una actualización, cambia el número de VERSION.
const VERSION = 'v1.1.0';
const CACHE = 'mis-finanzas-' + VERSION;
const FILES = [
  './', './index.html', './manifest.webmanifest',
  './css/styles.css', './js/app.js', './js/core.js', './js/db.js', './js/ui.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/icon-maskable-512.png', './icons/apple-touch-icon.png', './icons/favicon.png',
  './fonts/dm-serif-display.woff2', './fonts/dm-serif-display-italic.woff2', './fonts/inter.woff2',
];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith('mis-finanzas-') && k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('message', (e) => { if (e.data === 'skipWaiting') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).catch(() => caches.match('./index.html')))
  );
});
