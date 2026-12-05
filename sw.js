// App shell cache. Data from Supabase is never cached here.
var CACHE = 'jems-audit-s7i-v31';
var SHELL = ['./', 'index.html', 'style.css?v=31', 'app.js?v=31', 'config.js?v=31', 'audit.js?v=31', 'tasting.js?v=31', 'mystery.js?v=31', 'trends.js?v=31', 'export.js?v=31', 'settings.js?v=31', 'settings2.js?v=31', 'guest.html', 'guide.html', 'guide-hq.html', 'icons/sun-light-ink.png', 'vendor/supabase.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/logo-dark-ink.png', 'icons/logo-light-ink.png', 'icons/sun-dark-ink.png'];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(SHELL); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  // network first, fall back to cache when offline
  // only good answers go to the cache; only a page (not an image or script) falls back to the app
  e.respondWith(fetch(e.request).then(function (r) {
    if (r.ok) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); }
    return r;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()); }); }));
});
