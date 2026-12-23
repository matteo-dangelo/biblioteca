/* Biblioteca MDA: tiene sul dispositivo i file dell'app, così si apre anche senza rete.

   I libri non passano di qui: li scarica e li conserva la pagina (deposito.js).
   VERSIONE e GUSCIO li scrive strumenti/pubblica.py a ogni pubblicazione: se un file
   dell'app cambia, cambia la versione, e il browser prende da solo i file nuovi. */
var VERSIONE = '0bbdeeb04ece';
var GUSCIO = ["./", "app.js", "base.css", "caratteri/eb-garamond-latin-ext-wght-italic.woff2", "caratteri/eb-garamond-latin-ext-wght-normal.woff2", "caratteri/eb-garamond-latin-wght-italic.woff2", "caratteri/eb-garamond-latin-wght-normal.woff2", "caratteri/hanken-grotesk-latin-ext-wght-normal.woff2", "caratteri/hanken-grotesk-latin-wght-normal.woff2", "deposito.js", "icone/icona-180.png", "icone/icona-192.png", "icone/icona-512.png", "icone/icona-maschera-512.png", "lettura.css", "lettura.js", "manifest.webmanifest", "scaffale.css", "scaffale.js", "texture/back.jpg", "texture/paper.jpg", "texture/plank.jpg", "texture/rail.jpg", "texture/upright.jpg"];
var NOME = 'biblioteca-app-' + VERSIONE;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(NOME).then(function (c) {
    return c.addAll(GUSCIO.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (nomi) {
    return Promise.all(nomi.filter(function (n) { return n.indexOf('biblioteca-app-') === 0 && n !== NOME; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  var base = new URL('./', self.location).pathname;
  if (u.pathname.indexOf(base) !== 0 || u.pathname.slice(base.length).indexOf('dati/') === 0) return;
  e.respondWith(caches.open(NOME).then(function (c) {
    return c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }).then(function (t) { return t || fetch(r); });
  }));
});
