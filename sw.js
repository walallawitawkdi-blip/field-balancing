// Offline support: keep the app files on the phone. Bump VERSION when files change.
const VERSION = 'fb-stage1-v4';
const FILES = ['./', './index.html', './css/app.css', './js/app.js', './js/cmath.js', './js/store.js', './js/draw.js', './js/ocr.js', './js/photo.js', './manifest.webmanifest', './icons/icon-192.png', './icons/icon-512.png'];
// The photo reader (vendor/tesseract, about 7 MB) is fetched the first time it is used, then served from the cache.
const READER = 'fb-reader-v7.0.0';

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k !== VERSION && k !== READER).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/vendor/')) {
    // big files that never change at the same path: cache first
    e.respondWith(caches.open(READER).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => { if (r.ok) c.put(e.request, r.clone()); return r; }))));
    return;
  }
  // app files: network first (so updates arrive when online), cache as the offline fallback
  e.respondWith(
    fetch(e.request).then(r => { const copy = r.clone(); caches.open(VERSION).then(c => c.put(e.request, copy)); return r; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('./index.html')))
  );
});
