/* Biblioteca MDA, il filo che tiene insieme le viste: scaffale, saga, scheda del libro, lettura, impostazioni.

   Una sola pagina. Ogni passaggio (scaffale -> saga -> libro) mette una voce nella cronologia
   del browser, così il tasto "indietro" del telefono torna di un passo e non esce dall'app.
   L'indirizzo dice dove si è: nulla per lo scaffale, #saga/<id>, #libro/<id> (la scheda), #leggi/<id>, #impostazioni, #archivio.
   La scheda di un libro si disegna nello stesso riquadro della saga, l'archivio in quello dello scaffale.
   Dove la cronologia non si può usare (certe anteprime), l'app tiene il conto da sé. */
(function () {
  'use strict';

  // Dopo un aggiornamento dell'app, sw.js ricarica la pagina aggiungendo «?v=...» all'indirizzo.
  // Qui lo si toglie, e si torna dove si era (saga o libro): sw.js non lo sa, la pagina se l'era segnato.
  try {
    var qui = new URL(window.location.href);
    if (qui.searchParams.has('v')) {
      qui.searchParams.delete('v');
      var dove = '';
      try { dove = window.sessionStorage.getItem('biblioteca.dove') || ''; } catch (e1) { dove = ''; }
      if (!/^#((saga|libro|leggi)\/[a-z0-9-]+|impostazioni|archivio)$/.test(dove)) dove = '';
      window.history.replaceState(null, '', qui.pathname + qui.search + (qui.hash || dove));
    }
  } catch (e) { /* l'indirizzo resta com'è: non cambia niente */ }

  var $ = function (id) { return document.getElementById(id); };
  var VISTE = ['scaffale', 'saga', 'lettura', 'impostazioni'];
  var stato = null;          // dove si è: { vista, id, n }   n = quanti passi dentro l'app
  var pronta = false;        // il catalogo è arrivato e lo scaffale è pronto
  var livello = 0;
  var storia = true;         // la cronologia del browser si può usare
  var pila = [];             // i passi fatti, quando la cronologia non si può usare
  var quote = {};            // a che altezza si era su scaffale e saghe, per ritrovarla tornando
  var dopoAvviso = 0, daDire = '';

  function chiave(s) { return s.vista + ':' + (s.id || ''); }
  function indirizzo(s) {
    if (s.vista === 'saga') return '#saga/' + s.id;
    if (s.vista === 'libro') return '#libro/' + s.id;
    if (s.vista === 'lettura') return '#leggi/' + s.id;
    if (s.vista === 'impostazioni' || s.vista === 'archivio') return '#' + s.vista;
    return window.location.pathname + window.location.search;
  }
  function daIndirizzo() {
    if (window.location.hash === '#impostazioni' || window.location.hash === '#archivio') return { vista: window.location.hash.slice(1), id: '' };
    var m = /^#(saga|libro|leggi)\/([a-z0-9-]+)$/.exec(window.location.hash);
    return m ? { vista: m[1] === 'leggi' ? 'lettura' : m[1], id: m[2] } : { vista: 'scaffale', id: '' };
  }
  function valida(s) {
    if (s.vista === 'impostazioni' || s.vista === 'archivio') return s;
    if (s.vista === 'saga' && window.Scaffale.haSaga(s.id)) return s;
    if (s.vista === 'lettura' && window.Scaffale.haLibro(s.id)) return s;
    if (s.vista === 'libro' && window.Scaffale.haLibro(s.id)) {
      var dove = window.Scaffale.schedaDelLibro(s.id);       // un libro solo nell'opera: la sua scheda è la pagina dell'opera
      return dove.vista === 'libro' ? s : { vista: 'saga', id: dove.id, n: s.n };
    }
    return { vista: 'scaffale', id: '', n: s.n };
  }

  function avvisa(messaggio, fisso) {
    var a = $('avviso');
    a.textContent = messaggio; a.hidden = false;
    clearTimeout(dopoAvviso);
    if (!fisso) dopoAvviso = setTimeout(function () { a.hidden = true; }, 2600);
  }

  function mostra(s) {
    s = valida(s);
    if (stato && chiave(stato) === chiave(s)) {
      if (typeof s.n === 'number') stato.n = s.n;
      return;
    }
    if (stato) {
      if (stato.vista === 'lettura') window.Lettura.chiudi();
      else quote[chiave(stato)] = window.scrollY;
    }
    stato = s;
    try { window.sessionStorage.setItem('biblioteca.dove', s.vista === 'scaffale' ? '' : indirizzo(s)); } catch (e) { /* non importa */ }
    clearTimeout(dopoAvviso); $('avviso').hidden = true;      // un avviso non segue da una vista all'altra
    if (daDire) { avvisa(daDire); daDire = ''; }              // salvo quello che spiega perché si è tornati indietro
    var riquadro = s.vista === 'libro' ? 'saga' : s.vista === 'archivio' ? 'scaffale' : s.vista;
    VISTE.forEach(function (v) { $('vista-' + v).hidden = v !== riquadro; });
    document.body.className = 'v-' + riquadro;
    document.documentElement.classList.toggle('in-lettura', s.vista === 'lettura');
    if (s.vista !== 'impostazioni') window.Aspetto.vedi(window.Scaffale.siglaDi(s));     // i temi «per universo» seguono quello che si guarda
    if (s.vista === 'impostazioni') {
      document.title = 'Settings \u00b7 Biblioteca MDA';
      window.Impostazioni.mostra();
      window.scrollTo(0, quote[chiave(s)] || 0);
    } else if (s.vista === 'scaffale' || s.vista === 'archivio') {
      document.title = s.vista === 'archivio' ? 'Archive \u00b7 Biblioteca MDA' : 'Biblioteca MDA';
      window.Scaffale.mostra(s.vista === 'archivio');
      window.scrollTo(0, quote[chiave(s)] || 0);
    } else if (s.vista === 'saga') {
      document.title = window.Scaffale.mostraSaga(s.id) + ' \u00b7 Biblioteca MDA';
      window.scrollTo(0, quote[chiave(s)] || 0);
    } else if (s.vista === 'libro') {
      document.title = window.Scaffale.mostraLibro(s.id) + ' \u00b7 Biblioteca MDA';
      window.scrollTo(0, quote[chiave(s)] || 0);
    } else {
      window.scrollTo(0, 0);
      Promise.all([window.Deposito.libro(s.id), window.Deposito.copertina(s.id), window.Deposito.apertura(s.id)]).then(function (r) {
        if (stato === s) window.Lettura.apri(r[0], r[1], s.punto, r[2]);
      }).catch(function () {
        if (stato !== s) return;
        daDire = 'This book could not be opened.';
        indietro();
      });
    }
  }

  // alPosto: la vista prende il posto di quella in cronologia. 'sopra': prende il posto di una voce che sta un passo
  // sopra la vista di adesso (il pannello aperto nel libro), così «indietro» torna alla vista di adesso.
  function vai(dove, alPosto) {
    var sopra = alPosto === 'sopra';
    var s = { vista: dove.vista, id: dove.id || '', n: alPosto && !sopra ? livello : livello + 1 };
    if (storia) {
      var come = alPosto ? 'replaceState' : 'pushState';
      try { window.history[come](s, '', indirizzo(s)); }
      catch (e) { try { window.history[come](s, ''); } catch (e2) { storia = false; } }
    }
    if (!storia && (!alPosto || sopra) && stato) pila.push(stato);
    livello = s.n;
    if (dove.punto) s.punto = dove.punto;      // un momento della scaletta: vale per questa apertura, non entra nella cronologia
    mostra(s);
  }

  function indietro() {
    if (storia && stato && stato.n > 0) { window.history.back(); return; }
    if (!storia && pila.length) { var p = pila.pop(); livello = p.n || 0; mostra(p); return; }
    // si è arrivati qui direttamente (pagina ricaricata, indirizzo salvato): si sale di un piano
    var su = null;
    if (stato && stato.vista === 'lettura') su = window.Scaffale.schedaDelLibro(stato.id);
    else if (stato && stato.vista === 'libro') su = { vista: 'saga', id: window.Scaffale.sagaDelLibro(stato.id) };
    else if (stato && stato.vista === 'saga' && window.Scaffale.inArchivio(stato.id)) { vai({ vista: 'archivio' }, true); return; }
    vai(su && su.id ? su : { vista: 'scaffale' }, true);
  }

  window.addEventListener('popstate', function (e) {
    if (!pronta) return;      // il catalogo non è ancora arrivato: all'arrivo si legge l'indirizzo com'è in quel momento
    var s = e.state && e.state.vista ? e.state : daIndirizzo();
    if (typeof s.n === 'number') livello = s.n;
    mostra({ vista: s.vista, id: s.id || '', n: s.n });
  });

  var larga = window.innerWidth;
  window.addEventListener('resize', function () {
    if (window.innerWidth === larga) return;
    larga = window.innerWidth;
    ridisegna();
  });

  $('saga-indietro').addEventListener('click', indietro);
  $('impostazioni-indietro').addEventListener('click', indietro);
  $('archivio-indietro').addEventListener('click', indietro);
  $('apri-archivio').addEventListener('click', function () { vai({ vista: 'archivio' }); });
  $('apri-impostazioni').addEventListener('click', function () { vai({ vista: 'impostazioni' }); });

  function ridisegna() {
    if (!stato) return;
    var y = window.scrollY;
    if (stato.vista === 'scaffale' || stato.vista === 'archivio') window.Scaffale.mostra(stato.vista === 'archivio');
    else if (stato.vista === 'saga') window.Scaffale.mostraSaga(stato.id);
    else if (stato.vista === 'libro') window.Scaffale.mostraLibro(stato.id);
    else return;
    window.scrollTo(0, y);
  }

  window.App = { vai: vai, indietro: indietro, avvisa: avvisa };

  // ------------------------------------------------------------ la chiave (sito con i libri cifrati)
  function chiedeChiave(sbagliata) {
    VISTE.forEach(function (v) { $('vista-' + v).hidden = true; });
    $('vista-chiave').hidden = false;
    document.body.className = 'v-chiave';
    var errore = $('chiave-errore');
    errore.hidden = !sbagliata;
    if (sbagliata) errore.textContent = 'The key saved on this device no longer opens the library. Paste the new one.';
    try { $('chiave-campo').focus(); } catch (e) { /* non importa */ }
  }
  $('chiave-modulo').addEventListener('submit', function (e) {
    e.preventDefault();
    var campo = $('chiave-campo'), bottone = $('chiave-apri'), errore = $('chiave-errore');
    bottone.disabled = true; errore.hidden = true;
    window.Deposito.apri(campo.value).then(function () {
      bottone.disabled = false;
      campo.value = '';
      $('vista-chiave').hidden = true;
      parti();
    }, function (err) {
      bottone.disabled = false;
      var codice = err && err.codice;
      errore.textContent = codice === 'rete' ? 'No connection: the key can be checked only online, the first time.'
        : codice === 'vecchio' ? 'This browser is too old to open the library.'
        : 'That key does not open this library.';
      errore.hidden = false;
    });
  });

  // I libri restano sul dispositivo: si scaricano tutti alla prima apertura, poi solo quelli cambiati.
  function custodisci() {
    var riga = $('scorta');
    try { if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {}); } catch (e) { /* non importa */ }
    window.Deposito.tieniTutto(function (fatti, totale) {
      riga.textContent = fatti < totale ? 'Saving the books on this device: ' + fatti + ' of ' + totale
        : 'All ' + (totale - 1) + ' books are on this device.';
    }).then(function (r) {
      if (!r) riga.textContent = '';
      tieniCaratteri();
    }, function () {
      riga.textContent = 'Some books are not on this device yet. They will be saved the next time the library opens online.';
    });
  }

  // Anche i caratteri dei libri, dopo i libri: così si possono scegliere tutti anche senza rete. Stanno in una scorta loro, che gli
  // aggiornamenti dell'app non toccano (sw.js la legge per prima).
  function tieniCaratteri() {
    if (!window.caches || !window.fetch) return;
    Promise.all([window.caches.open('biblioteca-caratteri'), fetch('caratteri.css').then(function (r) { return r.ok ? r.text() : ''; })]).then(function (r) {
      var file = r[1].match(/caratteri-libro\/[a-z0-9-]+\.woff2/g) || [], c = r[0];
      var prossimo = function () {
        var f = file.shift();
        if (!f) return Promise.resolve();
        return c.match(f).then(function (gia) { return gia ? null : c.add(f); }).then(prossimo);
      };
      return Promise.all([prossimo(), prossimo()]);
    }).catch(function () { /* la prossima volta */ });
  }

  function parti() {
   window.Deposito.catalogo().then(function (catalogo) {
    window.Scaffale.prepara(catalogo);
    pronta = true;
    var s = daIndirizzo(), gia = null;
    try { gia = window.history.state; } catch (e) { gia = null; }
    s.n = gia && typeof gia.n === 'number' ? gia.n : 0;
    try { window.history.replaceState({ vista: s.vista, id: s.id, n: s.n }, ''); } catch (e) { storia = false; }
    livello = s.n;
    mostra(s);
    // le etichette si misurano con i caratteri veri: quando sono arrivati, si ridisegna una volta
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(ridisegna, function () {});
    if (window.Deposito.cifrati) custodisci();
   }).catch(function (e) {
    var codice = e && e.codice;
    if (codice === 'chiusa' || codice === 'chiave') chiedeChiave(codice === 'chiave');
    else if (codice === 'vecchio') avvisa('This browser is too old to open the library.', true);
    else if (codice === 'rete') avvisa('No connection, and the library is not on this device yet.', true);
    else avvisa('The library could not be loaded.', true);
   });
  }

  // Il sito tiene sul dispositivo anche l'app stessa, così si apre senza rete (sw.js, scritto da strumenti/pubblica.py).
  if (window.Deposito.cifrati && 'serviceWorker' in navigator) {
    try { navigator.serviceWorker.register('sw.js').catch(function () {}); } catch (e) { /* non importa */ }
  }
  parti();
})();
