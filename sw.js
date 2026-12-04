// App shell cache. Data from Supabase is never cached here.
var CACHE = 'jems-audit-s7a-v18';
var SHELL = ['./', 'index.html', 'style.css?v=17', 'app.js?v=17', 'config.js?v=17', 'audit.js?v=17', 'tasting.js?v=17', 'mystery.js?v=17', 'trends.js?v=17', 'export.js?v=17', 'settings.js?v=17', 'settings2.js?v=17', 'tree.js?v=17', 'guest.html', 'vendor/supabase.js',
  'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png',
  'icons/logo-dark-ink.png', 'icons/logo-light-ink.png', 'icons/sun-dark-ink.png', 'icons/sun-light-ink.png'];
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
  e.respondWith(fetch(e.request).then(function (r) {
    var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
    return r;
  }).catch(function () { return caches.match(e.request).then(function (r) { return r || caches.match('index.html'); }); }));
});
