/* Biblioteca MDA, pagina di lettura.

   Che cosa fa:
   - mostra un libro (libro.json, fatto da strumenti/converti.py) a scorrimento verticale,
     un capitolo dopo l'altro: il capitolo seguente si aggiunge da solo quando ci si avvicina alla fine;
   - ingrandisce e rimpicciolisce il testo (due dita, Ctrl + rotella, pannello "Aa"): cambia la
     grandezza dei caratteri e la colonna si ricompone, senza scorrimento laterale;
   - tiene il segnalibro da sola: capitolo, capoverso, punto nel capoverso e le prime parole del
     capoverso, così il punto si ritrova anche se il testo è stato rivisto.

   È una delle tre viste dell'app (index.html). La apre e la chiude app.js:
   Lettura.apri(libro, copertina) e Lettura.chiudi(). Il libro lo fornisce deposito.js. */
(function () {
  'use strict';

  var RIGA = 76;                       // px dall'alto: la riga a cui si riferisce il segnalibro
  var CORPO_MIN = 14, CORPO_MAX = 46;  // grandezza del testo, in px
  var AVANTI = 1600;                   // px: sotto questa distanza dalla fine si aggiunge il capitolo dopo
  var TENUTI = 4;                      // capitoli tenuti nella pagina mentre si legge di seguito
  var CHIAVE = { corpo: 'biblioteca.corpo', segno: 'biblioteca.segno.' };

  var $ = function (id) { return document.getElementById(id); };
  var radice = document.documentElement;
  var testo = $('testo'), fondo = $('fondo'), precedente = $('precedente');
  var cursore = $('corpo-cursore');

  var libro = null, n = 0;             // il libro e il numero dei capitoli
  var primo = 0, ultimo = -1;          // capitoli presenti nella pagina
  var corpo = 19;
  var pronto = false;                  // falso finché la pagina non è al suo posto: prima non si salva
  var toccato = false;                 // il lettore ha già mosso la pagina
  var ultimaPos = null, ultimoY = 0, larghezza = window.innerWidth;
  var aperto = null;                   // pannello aperto
  var tattile = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  var memoria = window.Memoria;        // memoria del dispositivo (deposito.js)

  // ------------------------------------------------------------ testo
  // Un capoverso è una stringa. Può cominciare con <k parole>, che dicono che cos'è (lettera, stampa,
  // nota, doc, fine, apre, chiude, testata, titolino, destra, centro, versi, luogo: vedi strumenti/converti.py);
  // dentro, i soli segni sono <i>, <b>, <s> e <br>.
  function specie(b) { var m = /^<k ([^>]*)>/.exec(b); return m ? m[1].split(' ') : []; }
  function piano(b) { return b.replace(/^<k [^>]*>/, '').replace(/<br>/g, ' ').replace(/<\/?[ibs]>/g, ''); }

  function riempi(el, b) {
    var pezzi = b.replace(/^<k [^>]*>/, '').split(/(<\/?[ibs]>|<br>)/), pila = [el];
    for (var i = 0; i < pezzi.length; i++) {
      var p = pezzi[i];
      if (p === '<i>' || p === '<b>' || p === '<s>') {
        var nodo = document.createElement(p === '<i>' ? 'em' : p === '<b>' ? 'strong' : 's');
        pila[pila.length - 1].appendChild(nodo); pila.push(nodo);
      } else if (p === '</i>' || p === '</b>' || p === '</s>') {
        if (pila.length > 1) pila.pop();
      } else if (p === '<br>') {
        pila[pila.length - 1].appendChild(document.createElement('br'));
      } else if (p) {
        pila[pila.length - 1].appendChild(document.createTextNode(p));
      }
    }
  }

  function fregio() {
    var f = document.createElement('div');
    f.className = 'fregio'; f.setAttribute('aria-hidden', 'true');
    f.appendChild(document.createElement('i')); f.appendChild(document.createElement('b')); f.appendChild(document.createElement('i'));
    return f;
  }

  function sezione(c) {
    var cap = libro.capitoli[c];
    var s = document.createElement('section');
    s.className = 'capitolo'; s.dataset.c = c;
    var t = document.createElement('header');
    t.className = 'testata blocco'; t.dataset.c = c; t.dataset.b = -1;
    if (cap.numero) {
      var num = document.createElement('div');
      num.className = 'numero'; num.textContent = cap.numero; t.appendChild(num);
    }
    var h = document.createElement('h2');
    h.textContent = cap.titolo; t.appendChild(h);
    t.appendChild(fregio());
    s.appendChild(t);
    var dopoStacco = true;
    for (var i = 0; i < cap.blocchi.length; i++) {
      var b = cap.blocchi[i], el;
      if (b === '') {
        el = document.createElement('div'); el.className = 'stacco blocco'; el.setAttribute('role', 'separator');
        dopoStacco = true;
      } else {
        var k = specie(b);
        el = document.createElement('p');
        el.className = 'blocco' + (k.length ? ' k-' + k.join(' k-') : (dopoStacco ? ' primo' : ''));
        if (k.indexOf('versi') >= 0) {      // ogni verso è una riga a sé: se non entra, la parte che va a capo rientra
          var righe = b.replace(/^<k [^>]*>/, '').split('<br>');
          for (var v = 0; v < righe.length; v++) {
            var verso = document.createElement('span'); verso.className = 'verso';
            riempi(verso, righe[v]); el.appendChild(verso);
          }
        } else riempi(el, b);
        dopoStacco = k.indexOf('luogo') >= 0 || k.indexOf('titolino') >= 0 || k.indexOf('titolino2') >= 0;
      }
      el.dataset.c = c; el.dataset.b = i;
      s.appendChild(el);
    }
    return s;
  }

  function fine() {
    var d = document.createElement('div');
    d.className = 'fine';
    d.appendChild(fregio());
    // Se il libro finisce già con una sua riga («End of Book One» scritto dall'autore) basta il fregio.
    var ultimi = libro.capitoli[n - 1].blocchi, coda = ultimi.length ? specie(ultimi[ultimi.length - 1]) : [];
    if (coda.indexOf('fine') < 0) {
      var m = /^Book [A-Z][a-z]+/.exec(libro.sottotitolo || '') || /-(book)-([a-z]+)(-|$)/.exec(libro.id || '');
      var volume = m ? (m[2] ? 'Book ' + m[2].charAt(0).toUpperCase() + m[2].slice(1) : m[0]) : '';
      d.appendChild(document.createTextNode(volume ? 'End of ' + volume : 'The End'));
    }
    return d;
  }

  function aggiungi() {
    if (ultimo >= n - 1) return false;
    ultimo++;
    testo.appendChild(sezione(ultimo));
    if (ultimo === n - 1) testo.appendChild(fine());
    return true;
  }

  function riempiFondo() {
    var giri = 0;
    while (giri++ < 4 && ultimo < n - 1 && fondo.getBoundingClientRect().top < window.innerHeight + AVANTI) aggiungi();
  }

  // Leggendo a lungo i capitoli si accumulano: quelli già letti e lontani si tolgono,
  // così ricomporre il testo (zoom) resta rapido. Il punto di lettura non si muove.
  function sfoltisci() {
    if (pizzico || aperto) return;
    var p = alla(RIGA), tolto = false;
    if (!p) return;
    while (ultimo - primo + 1 > TENUTI && p.c >= primo + 2) {
      testo.removeChild(testo.querySelector('.capitolo'));
      primo++; tolto = true;
    }
    if (!tolto) return;
    aggiornaPrecedente();
    var r = p.el.getBoundingClientRect();
    var d = r.top + p.f * r.height - RIGA;
    if (Math.abs(d) > 0.5) { window.scrollBy(0, d); ultimoY = window.scrollY; }
  }

  function aggiornaPrecedente() {
    if (primo > 0) {
      var cap = libro.capitoli[primo - 1];
      precedente.textContent = 'Previous chapter: ' + (cap.numero ? cap.numero + '. ' : '') + cap.titolo;
      precedente.hidden = false;
    } else {
      precedente.hidden = true;
    }
  }

  function mostraDa(c) {
    testo.textContent = '';
    primo = c; ultimo = c - 1;
    aggiungi();
    aggiornaPrecedente();
  }

  // ------------------------------------------------------------ posizione
  // Il blocco che sta alla quota y dello schermo, e il punto (da 0 a 1) in cui y lo taglia.
  function alla(y) {
    var bl = testo.getElementsByClassName('blocco');
    var lo = 0, hi = bl.length - 1;
    if (hi < 0) return null;
    while (lo < hi) {
      var mid = (lo + hi) >> 1;
      if (bl[mid].getBoundingClientRect().bottom > y) hi = mid; else lo = mid + 1;
    }
    var el = bl[lo], r = el.getBoundingClientRect();
    var f = r.height ? (y - r.top) / r.height : 0;
    return { el: el, c: +el.dataset.c, b: +el.dataset.b, f: Math.max(0, Math.min(1, f)), y: y };
  }

  function barraAlta() { return $('barra').getBoundingClientRect().height; }

  function salta(y) {
    window.scrollTo(0, Math.max(0, Math.round(y)));
    ultimoY = window.scrollY;
  }

  function vai(c, b, f) {
    c = Math.max(0, Math.min(n - 1, c));
    if (c < primo || c > ultimo) mostraDa(c);
    var el = testo.querySelector('.blocco[data-c="' + c + '"][data-b="' + b + '"]') ||
             testo.querySelector('.blocco[data-c="' + c + '"]');
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (+el.dataset.b === -1 && !(f > 0.02)) {
      // inizio del capitolo: la sua testata subito sotto la barra
      salta(c === 0 ? 0 : window.scrollY + el.parentNode.getBoundingClientRect().top - barraAlta());
    } else {
      salta(window.scrollY + r.top + (f || 0) * r.height - RIGA);
    }
    riempiFondo();
  }

  // ------------------------------------------------------------ segnalibro
  function segna() {
    if (!pronto || !libro) return;
    var p = alla(RIGA);
    if (!p) return;
    var cap = libro.capitoli[p.c];
    ultimaPos = { c: p.c, b: p.b, f: p.f };
    memoria.scrivi(CHIAVE.segno + libro.id, JSON.stringify({
      v: 1, c: p.c, b: p.b, f: Math.round(p.f * 1000) / 1000,
      capitolo: cap.titolo, numero: cap.numero || '',
      parole: p.b >= 0 ? piano(cap.blocchi[p.b]).slice(0, 80) : '',
      quando: new Date().toISOString()
    }));
  }

  function insieme(s) { return s.toLowerCase().split(/[^a-z0-9\u00c0-\u024f]+/).filter(Boolean); }

  function somiglia(a, b) {            // quante parole di a stanno anche in b, da 0 a 1
    var pa = insieme(a), pb = {}, comuni = 0;
    if (!pa.length) return 0;
    insieme(b).forEach(function (w) { pb[w] = true; });
    pa.forEach(function (w) { if (pb[w]) comuni++; });
    return comuni / pa.length;
  }

  // Dal segnalibro salvato al punto nel libro di adesso. Se il testo è stato rivisto,
  // il punto si ritrova dalle prime parole del capoverso.
  function ritrova(s) {
    if (!s || typeof s.c !== 'number' || typeof s.b !== 'number') return null;
    var caps = libro.capitoli, c = s.c, f = +s.f || 0, i, k;
    if (!(c >= 0 && c < n) || (s.capitolo && caps[c].titolo !== s.capitolo)) {
      k = -1;
      for (i = 0; i < n; i++) if (caps[i].titolo === s.capitolo) { k = i; break; }
      c = k >= 0 ? k : Math.max(0, Math.min(n - 1, c));
    }
    var bl = caps[c].blocchi;
    if (s.b < 0) return { c: c, b: -1, f: f };
    if (!s.parole) return { c: c, b: Math.min(s.b, bl.length - 1), f: f };
    var uguale = function (cc, bb) { var x = caps[cc].blocchi[bb]; return !!x && piano(x).slice(0, 80) === s.parole; };
    if (uguale(c, s.b)) return { c: c, b: s.b, f: f };
    // stesso inizio, nel capoverso più vicino: prima nel capitolo, poi negli altri
    var ordine = [c];
    for (i = 1; i < n; i++) { if (c - i >= 0) ordine.push(c - i); if (c + i < n) ordine.push(c + i); }
    for (k = 0; k < ordine.length; k++) {
      var cc = ordine[k], lung = caps[cc].blocchi.length, meglio = -1;
      for (i = 0; i < lung; i++) {
        if (uguale(cc, i) && (meglio < 0 || Math.abs(i - s.b) < Math.abs(meglio - s.b))) meglio = i;
      }
      if (meglio >= 0) return { c: cc, b: meglio, f: f };
    }
    // inizio ritoccato: il capoverso del capitolo che gli somiglia di più
    var voto = 0, scelto = -1;
    for (i = 0; i < bl.length; i++) {
      if (!bl[i]) continue;
      var v = somiglia(s.parole, piano(bl[i]).slice(0, 160));
      if (v > voto || (v === voto && scelto >= 0 && Math.abs(i - s.b) < Math.abs(scelto - s.b))) { voto = v; scelto = i; }
    }
    if (scelto >= 0 && voto >= 0.6) return { c: c, b: scelto, f: f };
    return { c: c, b: Math.max(0, Math.min(s.b, bl.length - 1)), f: 0 };
  }

  // ------------------------------------------------------------ grandezza del testo
  function imposta(nuovo, ancora) {
    nuovo = Math.max(CORPO_MIN, Math.min(CORPO_MAX, nuovo));
    if (!ancora) ancora = alla(RIGA);
    corpo = nuovo;
    radice.style.setProperty('--corpo', nuovo + 'px');
    if (ancora) {
      var r = ancora.el.getBoundingClientRect();
      var d = r.top + ancora.f * r.height - ancora.y;
      if (Math.abs(d) > 0.5) { window.scrollBy(0, d); ultimoY = window.scrollY; }
    }
    cursore.value = Math.round(nuovo);
  }

  function fissa() {                   // a gesto finito: mezzo punto tondo, e si ricorda
    var tondo = Math.round(corpo * 2) / 2;
    if (tondo !== corpo) imposta(tondo);
    memoria.scrivi(CHIAVE.corpo, String(corpo));
    riempiFondo();
  }

  // due dita
  var pizzico = null, richiesto = 0, inFila = false;
  function distanza(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
  document.addEventListener('touchstart', function (e) {
    toccato = true;
    if (!libro || e.touches.length !== 2 || aperto) return;
    var y = (e.touches[0].clientY + e.touches[1].clientY) / 2;
    pizzico = { d0: distanza(e.touches) || 1, c0: corpo, ancora: alla(y) };
    if (e.cancelable) e.preventDefault();
  }, { passive: false });
  document.addEventListener('touchmove', function (e) {
    if (!pizzico || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    richiesto = pizzico.c0 * distanza(e.touches) / pizzico.d0;
    if (inFila) return;
    inFila = true;
    requestAnimationFrame(function () {
      inFila = false;
      if (pizzico) imposta(richiesto, pizzico.ancora);
    });
  }, { passive: false });
  function finePizzico(e) {
    if (!pizzico || e.touches.length >= 2) return;
    pizzico = null; fissa(); segna();
  }
  document.addEventListener('touchend', finePizzico);
  document.addEventListener('touchcancel', finePizzico);

  // Ctrl + rotella, e le due dita sul touchpad del PC
  var dopoRotella = 0;
  window.addEventListener('wheel', function (e) {
    toccato = true;
    if (!libro || !e.ctrlKey) return;
    e.preventDefault();
    if (aperto) return;
    var passo = Math.max(-60, Math.min(60, e.deltaY));
    imposta(corpo * Math.exp(-passo * 0.004), alla(e.clientY));
    clearTimeout(dopoRotella);
    dopoRotella = setTimeout(function () { fissa(); segna(); }, 250);
  }, { passive: false });

  // pannello "Aa"
  cursore.addEventListener('input', function () { imposta(+cursore.value); });
  cursore.addEventListener('change', function () { fissa(); segna(); });
  $('corpo-meno').addEventListener('click', function () { imposta(Math.round(corpo) - 1); fissa(); segna(); });
  $('corpo-piu').addEventListener('click', function () { imposta(Math.round(corpo) + 1); fissa(); segna(); });

  // ------------------------------------------------------------ pannelli
  // Un pannello aperto mette una voce nella cronologia: così il tasto "indietro" del
  // telefono chiude il pannello invece di uscire dal libro.
  var inStoria = false;
  function nascondi() {
    if (!aperto) return;
    $(aperto.pannello).hidden = true; $('velo').hidden = true;
    aperto.bottone.setAttribute('aria-expanded', 'false');
    var b = aperto.bottone; aperto = null;
    try { b.focus({ preventScroll: true }); } catch (e) { /* niente */ }
  }
  function chiudi() {
    if (!aperto) return;
    nascondi();
    if (inStoria) { inStoria = false; try { window.history.back(); } catch (e) { /* niente */ } }
  }
  function apriPannello(pannello, bottone) {
    if (aperto && aperto.pannello === pannello) { chiudi(); return; }
    nascondi();                        // da un pannello all'altro: la voce in cronologia resta quella
    document.body.classList.remove('barra-via');
    $(pannello).hidden = false; $('velo').hidden = false;
    $('velo').classList.toggle('chiaro', pannello === 'pannello-corpo');   // mentre si sceglie la grandezza la pagina resta chiara
    bottone.setAttribute('aria-expanded', 'true');
    aperto = { pannello: pannello, bottone: bottone };
    if (!inStoria) {
      try { window.history.pushState({ pannello: true }, ''); inStoria = true; } catch (e) { inStoria = false; }
    }
  }
  window.addEventListener('popstate', function () { inStoria = false; nascondi(); });
  $('velo').addEventListener('click', chiudi);
  document.addEventListener('keydown', function (e) { toccato = true; if (e.key === 'Escape') chiudi(); });
  document.addEventListener('mousedown', function () { toccato = true; });
  $('apri-corpo').addEventListener('click', function () { apriPannello('pannello-corpo', this); });
  $('apri-indice').addEventListener('click', function () {
    apriPannello('pannello-indice', this);
    if (!aperto) return;
    var p = alla(RIGA), qui = p ? p.c : 0, voci = $('indice-lista').querySelectorAll('button');
    for (var i = 0; i < voci.length; i++) {
      if (i === qui) voci[i].setAttribute('aria-current', 'true'); else voci[i].removeAttribute('aria-current');
    }
    if (voci[qui]) voci[qui].scrollIntoView({ block: 'center' });
  });

  function faiIndice(copertina) {
    $('indice-titolo').textContent = libro.titolo;
    $('indice-sotto').textContent = libro.sottotitolo || '';
    if (copertina) $('indice-copertina').src = copertina;
    $('indice-copertina').hidden = !copertina;
    var lista = $('indice-lista');
    lista.textContent = '';
    libro.capitoli.forEach(function (cap, i) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      var num = document.createElement('span'); num.className = 'n'; num.textContent = cap.numero || '';
      var tit = document.createElement('span'); tit.textContent = cap.titolo;
      b.appendChild(num); b.appendChild(tit);
      b.addEventListener('click', function () { chiudi(); vai(i, -1, 0); segna(); });
      li.appendChild(b); lista.appendChild(li);
    });
  }

  precedente.addEventListener('click', function () {
    if (primo <= 0) return;
    primo--;
    testo.insertBefore(sezione(primo), testo.firstChild);
    aggiornaPrecedente();
    vai(primo, -1, 0);
    segna();
  });

  $('indietro').addEventListener('click', function () {
    chiudi();                          // se c'è un pannello aperto, prima si chiude quello
    window.App.indietro();
  });

  // ------------------------------------------------------------ scorrimento
  var fotogramma = false, attesa = 0;
  window.addEventListener('scroll', function () {
    if (!libro) return;
    if (!fotogramma) {
      fotogramma = true;
      requestAnimationFrame(function () {
        fotogramma = false;
        if (!libro) return;
        var y = window.scrollY, d = y - ultimoY;
        if (Math.abs(d) >= 8) {
          ultimoY = y;
          if (tattile && !aperto && !pizzico) {
            if (d > 0 && y > 140) document.body.classList.add('barra-via');
            else if (d < 0) document.body.classList.remove('barra-via');
          }
        }
        riempiFondo();
      });
    }
    clearTimeout(attesa);
    attesa = setTimeout(function () { if (libro) { sfoltisci(); segna(); } }, 200);   // a pagina ferma
  }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') segna(); });
  window.addEventListener('pagehide', segna);
  window.addEventListener('resize', function () {
    if (window.innerWidth === larghezza) return;       // sul telefono cambia solo l'altezza: non si tocca nulla
    larghezza = window.innerWidth;
    if (libro && pronto && ultimaPos) vai(ultimaPos.c, ultimaPos.b, ultimaPos.f);
  });

  // ------------------------------------------------------------ apertura e chiusura
  function apri(dati, copertina) {
    libro = dati; n = libro.capitoli.length;
    pronto = false; toccato = false; ultimaPos = null; pizzico = null;
    larghezza = window.innerWidth;
    document.title = libro.titolo + (libro.sottotitolo ? ' \u00b7 ' + libro.sottotitolo : '');
    $('barra-titolo').textContent = libro.titolo;
    var salvato = parseFloat(memoria.leggi(CHIAVE.corpo));
    corpo = salvato >= CORPO_MIN && salvato <= CORPO_MAX ? salvato : (window.innerWidth >= 900 ? 21 : 19);
    radice.style.setProperty('--corpo', corpo + 'px');
    cursore.min = CORPO_MIN; cursore.max = CORPO_MAX; cursore.value = Math.round(corpo);
    faiIndice(copertina);

    var p = ritrova(memoria.segno(libro.id)) || { c: 0, b: -1, f: 0 };
    mostraDa(p.c);
    vai(p.c, p.b, p.f);
    ultimaPos = p;
    var aPosto = function () {
      if (libro !== dati) return;          // nel frattempo il libro è stato chiuso
      if (!toccato) vai(p.c, p.b, p.f);    // i caratteri sono arrivati: si rimette il punto al millimetro
      pronto = true;
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(aPosto, aPosto); else aPosto();
  }

  function chiudiLibro() {
    if (!libro) return;
    segna();
    nascondi();
    clearTimeout(attesa);
    libro = null; n = 0; pronto = false; pizzico = null;
    primo = 0; ultimo = -1;
    testo.textContent = ''; precedente.hidden = true;
    document.body.classList.remove('barra-via');
  }

  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

  window.Lettura = { apri: apri, chiudi: chiudiLibro };
})();
