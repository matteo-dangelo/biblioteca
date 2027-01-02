/* Biblioteca MDA: tiene sul dispositivo i file dell'app, così si apre anche senza rete.

   I libri non passano di qui: li scarica e li conserva la pagina (deposito.js).
   VERSIONE e GUSCIO li scrive strumenti/pubblica.py a ogni pubblicazione: se un file
   dell'app cambia, cambia la versione, e il browser prende da solo i file nuovi. */
var VERSIONE = '60c054056cc8';
var GUSCIO = ["./", "app.js", "aspetto.js", "base.css", "caratteri/atkinson-hyperlegible-next-latin-ext-wght-italic.woff2", "caratteri/atkinson-hyperlegible-next-latin-ext-wght-normal.woff2", "caratteri/atkinson-hyperlegible-next-latin-wght-italic.woff2", "caratteri/atkinson-hyperlegible-next-latin-wght-normal.woff2", "caratteri/barlow-condensed-latin-700-italic.woff2", "caratteri/cinzel-latin-wght-normal.woff2", "caratteri/eb-garamond-latin-ext-wght-italic.woff2", "caratteri/eb-garamond-latin-ext-wght-normal.woff2", "caratteri/eb-garamond-latin-wght-italic.woff2", "caratteri/eb-garamond-latin-wght-normal.woff2", "caratteri/hanken-grotesk-latin-ext-wght-normal.woff2", "caratteri/hanken-grotesk-latin-wght-normal.woff2", "caratteri/literata-latin-ext-wght-italic.woff2", "caratteri/literata-latin-ext-wght-normal.woff2", "caratteri/literata-latin-wght-italic.woff2", "caratteri/literata-latin-wght-normal.woff2", "caratteri/lora-latin-ext-wght-italic.woff2", "caratteri/lora-latin-ext-wght-normal.woff2", "caratteri/lora-latin-wght-italic.woff2", "caratteri/lora-latin-wght-normal.woff2", "caratteri/source-serif-4-latin-ext-wght-italic.woff2", "caratteri/source-serif-4-latin-ext-wght-normal.woff2", "caratteri/source-serif-4-latin-wght-italic.woff2", "caratteri/source-serif-4-latin-wght-normal.woff2", "caratteri.css", "caratteri.js", "copertina.js", "deposito.js", "disegni.css", "icone/icona-180.png", "icone/icona-192.png", "icone/icona-512.png", "icone/icona-maschera-512.png", "impostazioni.css", "impostazioni.js", "lettura.css", "lettura.js", "manifest.webmanifest", "scaffale.css", "scaffale.js", "temi.css", "texture/back.jpg", "texture/paper.jpg", "texture/plank.jpg", "texture/rail.jpg", "texture/upright.jpg"];
var NOME = 'biblioteca-app-' + VERSIONE;

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(NOME).then(function (c) {
    return c.addAll(GUSCIO.map(function (u) { return new Request(u, { cache: 'reload' }); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  var aggiornata = false;
  e.waitUntil(caches.keys().then(function (nomi) {
    var vecchi = nomi.filter(function (n) { return n.indexOf('biblioteca-app-') === 0 && n !== NOME; });
    aggiornata = vecchi.length > 0;
    return Promise.all(vecchi.map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }).then(function () {
    // Una versione nuova ha preso il posto di una vecchia: le pagine aperte girano ancora con i file
    // di prima, mentre i libri arrivano già nella forma nuova. Si ricaricano da sole, una volta,
    // così app e libri vanno sempre insieme. Alla prima installazione non c'è niente da ricaricare.
    if (aggiornata) ricarica();
    // senza aspettare: la pagina ricaricata chiede i file a questo stesso programma, che glieli dà
    // solo a messa in opera finita. Aspettarla qui vorrebbe dire aspettarsi a vicenda, per sempre.
  }));
});

function ricarica() {
  self.clients.matchAll({ type: 'window' }).then(function (pagine) {
    pagine.forEach(function (p) {
      // l'indirizzo con «?v=» in più è un indirizzo diverso: così la pagina si ricarica davvero anche
      // quando è dentro un libro (#leggi/...), dove lo stesso indirizzo non la farebbe ripartire.
      // app.js toglie poi «?v=» dalla barra e torna al libro che era aperto.
      try {
        var u = new URL(p.url);
        u.searchParams.set('v', VERSIONE);
        if (p.navigate) p.navigate(u.href).catch(function () {});
      } catch (x) { /* quella pagina resta com'è fino alla prossima apertura */ }
    });
  }).catch(function () {});
}

// I caratteri dei libri (caratteri-libro/) non fanno parte del guscio: sono tanti, e si terrebbero da capo a ogni versione.
// Hanno una scorta loro, che resta; la riempie anche la pagina, tutta, quando ha finito con i libri (app.js).
function carattere(r) {
  return caches.open('biblioteca-caratteri').then(function (c) {
    return c.match(r, { ignoreSearch: true }).then(function (t) {
      return t || fetch(r).then(function (n) { if (n.ok) c.put(r, n.clone()).catch(function () {}); return n; });
    });
  });
}

self.addEventListener('fetch', function (e) {
  var r = e.request, u = new URL(r.url);
  if (r.method !== 'GET' || u.origin !== self.location.origin) return;
  var base = new URL('./', self.location).pathname;
  if (u.pathname.indexOf(base) !== 0 || u.pathname.slice(base.length).indexOf('dati/') === 0) return;
  if (u.pathname.slice(base.length).indexOf('caratteri-libro/') === 0) { e.respondWith(carattere(r)); return; }
  e.respondWith(caches.open(NOME).then(function (c) {
    return c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true }).then(function (t) { return t || fetch(r); });
  }));
});
