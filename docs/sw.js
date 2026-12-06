/* Minhas Milhas — service worker: abre o app na hora e funciona sem internet. */
var VERSAO = 'mm-v17';
var ARQUIVOS = ['./', 'index.html', 'app.css?v=17', 'config.js?v=17', 'engine.js?v=17', 'store.js?v=17', 'vault.js?v=17', 'app.js?v=17', 'leva2.js?v=17', 'leva3.js?v=17', 'leva4.js?v=17', 'leva5.js?v=17', 'leva6.js?v=17', 'leva7.js?v=17', 'leva8.js?v=17', 'leva9.js?v=17', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png'];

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
  // página principal: tenta a rede primeiro (pega versão nova), cai no cache sem internet
  if (e.request.mode === 'navigate') {
    e.respondWith(fetch(e.request).then(function (resp) { var cp = resp.clone(); caches.open(VERSAO).then(function (c) { c.put('./', cp); }); return resp; })
      .catch(function () { return caches.match('./').then(function (r) { return r || caches.match('index.html'); }); }));
    return;
  }
  // app: responde do cache e atualiza por trás
  e.respondWith(caches.open(VERSAO).then(function (c) {
    return c.match(e.request, { ignoreSearch: false }).then(function (cache) {
      var rede = fetch(e.request).then(function (resp) { if (resp.ok) c.put(e.request, resp.clone()); return resp; }).catch(function () { return cache; });
      return cache || rede;
    });
  }));
});
