/* Minhas Milhas — service worker: abre o app na hora e funciona sem internet. */
var VERSAO = 'mm-v1';
var ARQUIVOS = ['./', 'index.html', 'app.css?v=1', 'config.js?v=1', 'engine.js?v=1', 'store.js?v=1', 'app.js?v=1', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSAO).then(function (c) { return c.addAll(ARQUIVOS); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k !== VERSAO; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  // servidor e login sempre pela rede
  if (/script\.google(usercontent)?\.com|accounts\.google\.com|googleapis\.com\/oauth/.test(url.host + url.pathname)) return;
  // fontes: guarda depois da primeira vez
  if (/fonts\.(googleapis|gstatic)\.com/.test(url.host)) {
    e.respondWith(caches.open(VERSAO).then(function (c) { return c.match(e.request).then(function (r) { return r || fetch(e.request).then(function (resp) { c.put(e.request, resp.clone()); return resp; }); }); }));
    return;
  }
  if (url.origin !== location.origin) return;
  // app: responde do cache e atualiza por trás
  e.respondWith(caches.open(VERSAO).then(function (c) {
    return c.match(e.request, { ignoreSearch: false }).then(function (cache) {
      var rede = fetch(e.request).then(function (resp) { if (resp.ok) c.put(e.request, resp.clone()); return resp; }).catch(function () { return cache; });
      return cache || rede;
    });
  }));
});
