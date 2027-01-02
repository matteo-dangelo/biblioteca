/* Biblioteca MDA, pagina di lettura.

   Che cosa fa:
   - mostra un libro (libro.json, fatto da strumenti/converti.py) a scorrimento verticale,
     un capitolo dopo l'altro: il capitolo seguente e quello precedente si aggiungono da soli quando
     ci si avvicina, così si scorre in su e in giù per tutto il libro senza fermarsi ai capitoli;
   - dice a che pagina del PDF si è (in basso), ci porta a una pagina data, e cerca parole nel libro;
   - il testo non si seleziona; sul telefono un tocco fa comparire o sparire la barra;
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
  var INDIETRO = 1600;                 // px: sotto questa distanza dall'inizio si aggiunge il capitolo prima
  var TENUTI = 4;                      // capitoli tenuti nella pagina mentre si legge di seguito
  var TROVATI = 200;                   // quanti risultati di una ricerca si elencano
  var CHIAVE = { segno: 'biblioteca.segno.' };

  var $ = function (id) { return document.getElementById(id); };
  var radice = document.documentElement;
  var testo = $('testo'), fondo = $('fondo'), folio = $('folio');
  var cursore = $('corpo-cursore');

  var libro = null, n = 0;             // il libro e il numero dei capitoli
  var primo = 0, ultimo = -1;          // capitoli presenti nella pagina
  // L'apertura: le pagine che nel PDF vengono prima del testo. La copertina è un'immagine; ex libris, frontespizio e indice
  // li compone l'app, sulla stessa carta e con gli stessi caratteri del libro (scelta di Matteo, 2.1.2027: prima erano immagini del PDF).
  // Nella pagina fa da capitolo numero -1, prima del primo: il libro comincia da lì, dalla copertina. Ogni pagina del PDF è un blocco
  // (data-b 0, 1, 2...), col suo numero: il conto delle pagine resta quello del PDF.
  var fronte = null, minimo = 0;       // le pagine d'apertura del libro aperto; -1 se ci sono, se no 0
  var corpo = 19;
  var pronto = false;                  // falso finché la pagina non è al suo posto: prima non si salva
  var toccato = false;                 // il lettore ha già mosso la pagina
  var visita = false;                  // libro aperto da un momento della scaletta: il segnalibro non si muove
  var ultimaPos = null, ultimoY = 0, larghezza = window.innerWidth;
  var aperto = null;                   // pannello aperto
  var tattile = window.matchMedia && window.matchMedia('(pointer: coarse)').matches;

  var memoria = window.Memoria;        // memoria del dispositivo (deposito.js)

  // ------------------------------------------------------------ testo
  // Un capoverso è una stringa. Può cominciare con <k parole>, che dicono che cos'è (lettera, stampa,
  // nota, doc, fine, apre, chiude, testata, titolino, destra, centro, versi, luogo: vedi strumenti/converti.py);
  // dentro, i soli segni sono <i>, <b>, <s>, <br> e <n 123>: lì, nel PDF, comincia la pagina 123.
  function specie(b) { var m = /^<k ([^>]*)>/.exec(b); return m ? m[1].split(' ') : []; }
  function piano(b) { return b.replace(/^<k [^>]*>/, '').replace(/<br>/g, ' ').replace(/<\/?[ibs]>|<n \d+>/g, ''); }

  function riempi(el, b) {
    var pezzi = b.replace(/^<k [^>]*>/, '').split(/(<\/?[ibs]>|<br>|<n \d+>)/), pila = [el];
    for (var i = 0; i < pezzi.length; i++) {
      var p = pezzi[i];
      if (p === '<i>' || p === '<b>' || p === '<s>') {
        var nodo = document.createElement(p === '<i>' ? 'em' : p === '<b>' ? 'strong' : 's');
        pila[pila.length - 1].appendChild(nodo); pila.push(nodo);
      } else if (p === '</i>' || p === '</b>' || p === '</s>') {
        if (pila.length > 1) pila.pop();
      } else if (p === '<br>') {
        pila[pila.length - 1].appendChild(document.createElement('br'));
      } else if (p.charAt(0) === '<' && p.charAt(1) === 'n') {
        var segno = document.createElement('span');          // non si vede: segna dove comincia una pagina del PDF
        segno.className = 'pag'; segno.dataset.n = p.slice(3, -1);
        pila[pila.length - 1].appendChild(segno);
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

  function nuovo(tag, classe, testo) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo) e.textContent = testo;
    return e;
  }
  // L'indice del libro: le righe dal capitolo «da» al capitolo «a» (escluso). Ogni riga porta al suo capitolo.
  function righeIndice(f, da, a) {
    for (var i = da; i < a; i++) (function (i) {
      var cap = libro.capitoli[i], r = nuovo('button', 'riga-indice');
      r.type = 'button';
      if (cap.parte) f.appendChild(nuovo('div', 'parte', cap.parte));
      if (numerato) r.appendChild(nuovo('span', 'n', cap.numero || ''));
      r.appendChild(nuovo('span', 't', cap.titolo));
      if (cap.pagina) { r.appendChild(nuovo('i')); r.appendChild(nuovo('span', 'p', cap.pagina)); }
      r.addEventListener('click', function () { vai(i, -1, 0); segna(); });
      f.appendChild(r);
    })(i);
  }
  // La copertina riempie lo schermo quando il libro si apre: larga come la pagina, alta come quello che si vede (sul telefono tutto,
  // perché lì la barra si nasconde; sul PC dalla barra in giù). Il disegno lo adatta copertina.js, che allunga solo il materiale vuoto.
  // Finché non è pronto, e per un istante, si vede la tinta del materiale (lettura.css).
  var tesa = null;                     // l'ultima fatta, { di, misura, tela }: capita di ridisegnare la stessa
  var carta = testo.parentNode, attesaCopertina = 0;
  function copri(f) {
    var largo = carta.clientWidth, sotto = tattile ? 0 : $('barra').offsetHeight, alto = window.innerHeight - sotto;
    if (!largo || alto < 120) return;
    var misura = largo + 'x' + alto;
    f.style.width = largo + 'px'; f.style.height = alto + 'px';
    f.style.marginTop = sotto - parseFloat(getComputedStyle(carta).paddingTop) + 'px';
    if (f.dataset.misura === misura) return;
    f.dataset.misura = misura;
    var di = fronte, im = f.querySelector('img'), metti = function (tela) {
      var c = f.querySelector('canvas');
      if (c && c !== tela) c.remove();
      f.classList.toggle('ripiego', !tela);
      if (tela) f.appendChild(tela);
    };
    if (tesa && tesa.di === di && tesa.misura === misura) { metti(tesa.tela); return; }
    var fai = function () {
      if (fronte !== di || f.dataset.misura !== misura) return;      // nel frattempo è cambiato il libro o lo schermo
      tesa = { di: di, misura: misura, tela: window.Copertina.stendi(im, largo, alto) };
      metti(tesa.tela);
    };
    (im.decode ? im.decode() : Promise.resolve()).then(function () { requestAnimationFrame(function () { setTimeout(fai, 0); }); }, function () { metti(null); });
  }
  function ricopri() {                 // la pagina ha cambiato misura: si aspetta che stia ferma
    clearTimeout(attesaCopertina);
    attesaCopertina = setTimeout(function () {
      var f = libro && testo.querySelector('.copertina');
      if (!f) return;
      var prima = f.offsetHeight, giu = f.getBoundingClientRect().bottom <= 0;
      copri(f);
      if (giu) { window.scrollBy(0, f.offsetHeight - prima); ultimoY = window.scrollY; }       // chi sta leggendo più sotto non si muove
      aggiornaFolio();
    }, 120);
  }
  if (window.ResizeObserver) new ResizeObserver(ricopri).observe(carta, { box: 'border-box' });
  var numerato = false;                // questo libro ha i capitoli numerati
  function apertura() {
    var s = document.createElement('section'), quante = fronte.pagine.length, pagineIndice = quante - 3, i;
    s.className = 'apertura'; s.dataset.c = -1;
    numerato = libro.capitoli.some(function (c) { return !!c.numero; });
    for (i = 0; i < quante; i++) {
      var f = document.createElement(i === 0 ? 'figure' : 'div');
      f.className = 'foglio blocco ' + (i === 0 ? 'copertina' : i === 1 ? 'ex-libris' : i === 2 ? 'frontespizio' : 'indice-libro');
      f.dataset.c = -1; f.dataset.b = i;
      var segno = document.createElement('span');                     // come nel testo: qui comincia la pagina i + 1
      segno.className = 'pag'; segno.dataset.n = i + 1; f.appendChild(segno);
      if (i === 0) {
        var im = document.createElement('img');
        im.alt = 'Cover'; im.decoding = 'async'; im.draggable = false;
        im.width = fronte.larga; im.height = fronte.alta; im.src = fronte.pagine[0];
        f.appendChild(im);
        copri(f);
      } else if (i === 1) {
        f.appendChild(nuovo('div', 'numero', 'Ex libris'));
        f.appendChild(fregio());
        var sigla = $('sigla-mda').cloneNode(true);
        sigla.removeAttribute('id'); sigla.removeAttribute('hidden');
        f.appendChild(sigla);
      } else if (i === 2) {
        f.appendChild(nuovo('h1', '', libro.titolo));
        f.appendChild(fregio());
        if (libro.sottotitolo) f.appendChild(nuovo('div', 'sottotitolo', libro.sottotitolo));
      } else {
        // un indice lungo nel PDF occupa due pagine: 31 righe sulla prima in A Song of Ice and Fire, 18 negli altri
        var prime = radice.dataset.u === 'a' ? 31 : 18, k = i - 3;
        var da = k === 0 ? 0 : Math.min(n, prime * k), a = k === pagineIndice - 1 ? n : Math.min(n, prime * (k + 1));
        if (k === 0) { f.appendChild(nuovo('h2', '', 'Index')); f.appendChild(fregio()); } else f.classList.add('seguito');
        righeIndice(f, da, a);
      }
      s.appendChild(f);
    }
    return s;
  }

  function sezione(c) {
    if (c < 0) return apertura();
    var cap = libro.capitoli[c];
    var s = document.createElement('section');
    s.className = 'capitolo'; s.dataset.c = c;
    var t = document.createElement('header');
    t.className = 'testata blocco'; t.dataset.c = c; t.dataset.b = -1;
    if (cap.parte) {                    // il capitolo che apre una parte del libro ne porta il titolo
      var parte = document.createElement('div');
      parte.className = 'parte'; parte.textContent = cap.parte; t.appendChild(parte);
    }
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

  // Sopra: quando ci si avvicina all'inizio dei capitoli in pagina si aggiunge quello prima.
  // La pagina si allunga verso l'alto e il punto di lettura resta dov'è.
  function riempiCima() {
    if (pizzico || primo <= minimo || testo.getBoundingClientRect().top < -INDIETRO) return false;
    var p = alla(RIGA);
    primo--;
    testo.insertBefore(sezione(primo), testo.firstChild);
    if (p) {
      var r = p.el.getBoundingClientRect();
      var d = r.top + p.f * r.height - RIGA;
      if (Math.abs(d) > 0.5) { window.scrollBy(0, d); ultimoY = window.scrollY; }
    }
    return true;
  }

  // Leggendo a lungo i capitoli si accumulano: quelli lontani dal punto di lettura, sopra o sotto,
  // si tolgono, così ricomporre il testo (zoom) resta rapido. Il punto di lettura non si muove.
  // Un capitolo si toglie solo se ne resta abbastanza fra lui e lo schermo: altrimenti tornerebbe subito.
  function sfoltisci() {
    if (pizzico || aperto) return;
    var p = alla(RIGA), tolto = false;
    var parti = function () { return testo.querySelectorAll('.apertura, .capitolo'); }, caps = parti();   // l'apertura conta come un capitolo
    if (!p) return;
    while (ultimo - primo + 1 > TENUTI && p.c >= primo + 2 && caps[1].getBoundingClientRect().top < -2 * INDIETRO) {
      testo.removeChild(caps[0]);
      primo++; tolto = true; caps = parti();
    }
    while (ultimo - primo + 1 > TENUTI && p.c <= ultimo - 2 &&
           caps[caps.length - 1].getBoundingClientRect().top > window.innerHeight + 2 * AVANTI) {
      var chiusa = testo.querySelector('.fine');
      if (chiusa) testo.removeChild(chiusa);
      testo.removeChild(caps[caps.length - 1]);
      ultimo--; caps = parti();
    }
    if (!tolto) return;
    var r = p.el.getBoundingClientRect();
    var d = r.top + p.f * r.height - RIGA;
    if (Math.abs(d) > 0.5) { window.scrollBy(0, d); ultimoY = window.scrollY; }
  }

  function mostraDa(c) {
    testo.textContent = '';
    primo = c; ultimo = c - 1;
    aggiungi();
    if (c < 0) aggiungi();             // dopo l'apertura c'è sempre già il primo capitolo: scorrendo lo si trova pronto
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
    c = Math.max(minimo, Math.min(n - 1, c));
    if (c < primo || c > ultimo) mostraDa(c);
    var el = testo.querySelector('.blocco[data-c="' + c + '"][data-b="' + b + '"]') ||
             testo.querySelector('.blocco[data-c="' + c + '"]');
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (c < 0 && !(f > 0.02)) {
      // una pagina dell'apertura: la copertina in cima a tutto, le altre subito sotto la barra
      if (+el.dataset.b === 0 && tattile) document.body.classList.add('barra-via');      // la copertina è a tutto schermo; un tocco riporta la barra
      salta(+el.dataset.b === 0 ? 0 : window.scrollY + r.top - barraAlta() - 8);
    } else if (+el.dataset.b === -1 && !(f > 0.02)) {
      // inizio del capitolo: la sua testata subito sotto la barra
      salta(c === 0 && !fronte ? 0 : window.scrollY + el.parentNode.getBoundingClientRect().top - barraAlta());
    } else {
      salta(window.scrollY + r.top + (f || 0) * r.height - RIGA);
    }
    riempiFondo();
    riempiCima();
    aggiornaFolio();
  }

  // ------------------------------------------------------------ pagine del PDF
  // I segni <n N> dicono dove comincia ogni pagina. Qui: a che pagina si è, e dove sta una pagina.
  var pagine = null, folioMostrato = 0;
  function preparaPagine() {
    pagine = null; folioMostrato = 0;
    folio.hidden = true; folio.textContent = '';
    if (!libro.pagine || !libro.pagine.ultima) return;
    var dove = {}, inizio = [], corrente = libro.capitoli[0].pagina || libro.pagine.prima, re = /<n (\d+)>/g, m;
    for (var c = 0; c < n; c++) {
      var bl = libro.capitoli[c].blocchi, riga = new Array(bl.length);
      for (var b = 0; b < bl.length; b++) {
        riga[b] = corrente;
        if (bl[b].indexOf('<n ') < 0) continue;
        re.lastIndex = 0;
        while ((m = re.exec(bl[b]))) { corrente = +m[1]; dove[corrente] = [c, b]; }
      }
      inizio.push(riga);
    }
    pagine = { prima: libro.pagine.prima, ultima: libro.pagine.ultima, dove: dove, inizio: inizio };
    folio.hidden = false;
  }
  // La pagina del PDF a cui appartiene la riga di lettura, in cima allo schermo: la stessa riga del segnalibro, così
  // il numero in basso è quello dell'indice, di «vai alla pagina» e della scaletta quando si arriva da lì.
  function paginaQui() {
    var segni = testo.getElementsByClassName('pag'), y = RIGA + 14;
    var lo = 0, hi = segni.length - 1, k = -1;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (segni[mid].getBoundingClientRect().top <= y) { k = mid; lo = mid + 1; } else hi = mid - 1;
    }
    var p = k >= 0 ? +segni[k].dataset.n : 0;
    var capi = testo.getElementsByClassName('capitolo');     // anche un capitolo comincia a una pagina sua
    for (var i = capi.length - 1; i >= 0; i--) {
      if (capi[i].getBoundingClientRect().top > y) continue;
      p = Math.max(p, libro.capitoli[+capi[i].dataset.c].pagina || 0);
      break;
    }
    return p || (primo < 0 ? 1 : libro.capitoli[primo].pagina || pagine.prima);
  }
  function aggiornaFolio() {
    if (!pagine || !libro) return;
    var p = paginaQui();
    if (p !== folioMostrato) { folioMostrato = p; folio.textContent = p + ' / ' + pagine.ultima; }
    // sulla copertina niente numero e niente segnalibro: cominciano con le pagine
    var f = primo < 0 ? testo.querySelector('.copertina') : null, fin = f ? f.getBoundingClientRect().bottom : -1;
    document.body.classList.toggle('copertina-sotto', fin > window.innerHeight - 46);
    document.body.classList.toggle('copertina-sopra', fin > 120);
  }
  function paginaDi(c, b, k) {         // la pagina in cui cade il carattere k del testo del capoverso
    if (!pagine) return 0;
    var t = libro.capitoli[c].blocchi[b].replace(/^<k [^>]*>/, ''), re = /<\/?[ibs]>|<br>|<n (\d+)>/g, m;
    var visti = 0, fin = 0, pag = pagine.inizio[c][b];
    while ((m = re.exec(t))) {
      visti += m.index - fin + (m[0] === '<br>' ? 1 : 0);
      fin = re.lastIndex;
      if (m[1]) { if (visti <= k) pag = +m[1]; else break; }
    }
    return pag;
  }
  function vaiPagina(p) {
    if (!pagine) return;
    p = Math.max(fronte ? 1 : pagine.prima, Math.min(pagine.ultima, Math.round(p) || pagine.prima));
    if (fronte && p <= fronte.pagine.length) { vai(-1, p - 1, 0); return; }      // una pagina dell'apertura
    p = Math.max(p, pagine.prima);
    while (p > pagine.prima && !pagine.dove[p]) p--;
    var d = pagine.dove[p];
    if (!d) { vai(0, -1, 0); return; }
    vai(d[0], d[1], 0);
    var segno = testo.querySelector('.pag[data-n="' + p + '"]');
    if (segno) {
      salta(window.scrollY + segno.getBoundingClientRect().top - RIGA);
      riempiFondo(); riempiCima(); aggiornaFolio();
    }
  }

  // ------------------------------------------------------------ segnalibro
  function segna() {
    if (!pronto || !libro) return;
    var p = alla(RIGA);
    if (!p) return;
    var cap = libro.capitoli[p.c];
    ultimaPos = { c: p.c, b: p.b, f: p.f };
    if (visita) return;                 // si è qui per rivedere una scena: il segnalibro resta dov'era
    if (p.c < 0) return;                // sulla copertina e sulle pagine prima del testo la lettura non è cominciata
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
    aspetto.mettiCorpo(corpo, true);   // per tutti, o solo per questo universo: lo sa aspetto.js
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
  $('apri-corpo').addEventListener('click', function () { rinomina(); apriPannello('pannello-corpo', this); });

  // Nel pannello «Aa», sotto la grandezza: per chi valgono le scelte, caratteri, righe, chiaro o scuro, carta (gli stessi delle impostazioni).
  var aspetto = window.Aspetto;
  var rinomina = aspetto.ambito($('corpo-ambito'), function () {
    var nome = '';
    if (libro) window.Scaffale.universi().forEach(function (u) { if (u.sigla === aspetto.qui()) nome = u.nome; });
    return nome;
  });
  aspetto.elenco('carattere', $('corpo-carattere'), 'Font');
  aspetto.elenco('titoli', $('corpo-titoli'), 'Chapter titles');
  aspetto.gruppo('interlinea', $('corpo-righe'));
  aspetto.gruppo('allinea', $('corpo-allinea'));
  aspetto.gruppo('modo', $('corpo-modo'));
  aspetto.gruppo('carta', $('corpo-carta'));
  $('corpo-tutte').addEventListener('click', function () {
    // la voce del pannello nella cronologia diventa quella delle impostazioni: da lì «indietro» torna al libro
    var eraInStoria = inStoria;
    inStoria = false;
    nascondi();
    window.App.vai({ vista: 'impostazioni' }, eraInStoria ? 'sopra' : false);
  });
  // Quando l'aspetto cambia (carattere, righe...) il testo si ridispone: la riga che si stava leggendo resta dov'era.
  var fermo = null;
  function rimetti() {
    if (!fermo || !libro || !fermo.el.isConnected) return;
    var r = fermo.el.getBoundingClientRect();
    var d = r.top + fermo.f * r.height - fermo.y;
    if (Math.abs(d) > 0.5) { window.scrollBy(0, d); ultimoY = window.scrollY; }
  }
  aspetto.ascolta(function () {
    fermo = libro && pronto ? alla(RIGA) : null;
    if (fermo) { var r = fermo.el.getBoundingClientRect(); if (r.top > fermo.y) fermo.y = r.top; }   // in cima al libro il primo blocco sta sotto la riga
  }, function () {
    if (!libro) return;
    corpo = aspetto.corpo(); cursore.value = Math.round(corpo);      // la grandezza può essere quella di un altro aspetto
    if (!fermo) return;
    var questo = fermo;
    rimetti();
    riempiFondo();
    aggiornaFolio();
    // un carattere nuovo arriva dopo un momento: quando c'è, si rimette il punto un'altra volta
    if (document.fonts && document.fonts.ready) {
      var poi = function () { if (fermo === questo) { rimetti(); riempiFondo(); aggiornaFolio(); segna(); } };
      window.setTimeout(function () { document.fonts.ready.then(poi, poi); }, 60);
    }
    segna();
  });
  // L'indice ha due elenchi: i capitoli e i momenti chiave del libro (la scaletta della sua scheda).
  var momenti = [], elenco = 'capitoli';      // l'elenco in vista resta quello scelto, da un libro all'altro
  function segnaQui() {                        // in ogni elenco, la voce del punto in cui si è
    var p = alla(RIGA), qui = (p ? p.c : 0) + (fronte ? 1 : 0), i;     // con l'apertura la prima voce è la copertina
    var voci = $('indice-lista').querySelectorAll('button');
    for (i = 0; i < voci.length; i++) {
      if (i === qui) voci[i].setAttribute('aria-current', 'true'); else voci[i].removeAttribute('aria-current');
    }
    var ora = -1;                              // l'ultimo momento cominciato prima di questo punto
    p = alla(RIGA + 8) || p;                   // qualche punto più giù: dopo un salto la scena comincia proprio sulla riga
    if (p) momenti.forEach(function (m, k) { if (m.c < p.c || (m.c === p.c && m.b <= p.b)) ora = k; });
    var scene = $('momenti-lista').querySelectorAll('button');
    for (i = 0; i < scene.length; i++) {
      if (i === ora) scene[i].setAttribute('aria-current', 'true'); else scene[i].removeAttribute('aria-current');
    }
    var voce = elenco === 'momenti' ? scene[Math.max(ora, 0)] : voci[qui];
    if (voce) voce.scrollIntoView({ block: 'center' });
  }
  function mostraElenco(quale) {
    elenco = quale;
    var cap = quale !== 'momenti' || !momenti.length;
    $('scheda-capitoli').setAttribute('aria-selected', String(cap));
    $('scheda-momenti').setAttribute('aria-selected', String(!cap));
    $('indice-capitoli').hidden = !cap;
    $('indice-momenti').hidden = cap;
  }
  $('scheda-capitoli').addEventListener('click', function () { mostraElenco('capitoli'); $('pannello-indice').scrollTop = 0; segnaQui(); });
  $('scheda-momenti').addEventListener('click', function () { mostraElenco('momenti'); $('pannello-indice').scrollTop = 0; segnaQui(); });

  $('apri-indice').addEventListener('click', function () {
    apriPannello('pannello-indice', this);
    if (!aperto) return;
    mostraElenco(elenco);
    segnaQui();
    $('vai-pagina').hidden = !pagine;
    if (pagine) {
      $('pagina-campo').min = fronte ? 1 : pagine.prima; $('pagina-campo').max = pagine.ultima;
      $('pagina-campo').value = paginaQui();
      $('pagina-di').textContent = 'of ' + pagine.ultima;
    }
  });
  $('vai-pagina').addEventListener('submit', function (e) {
    e.preventDefault();
    var p = parseInt($('pagina-campo').value, 10);
    if (!(p > 0)) return;
    try { $('pagina-campo').blur(); } catch (err) { /* niente */ }
    chiudi(); vaiPagina(p); segna();
  });

  function faiIndice(copertina) {
    $('indice-titolo').textContent = libro.titolo;
    $('indice-sotto').textContent = libro.sottotitolo || '';
    if (copertina) $('indice-copertina').src = copertina;
    $('indice-copertina').hidden = !copertina;
    var lista = $('indice-lista');
    lista.textContent = '';
    // con numeri lunghi (XXVIII, XXXVIII) la loro colonna si allarga, perché non tocchino il titolo
    lista.classList.toggle('numeri-lunghi', libro.capitoli.some(function (c) { return (c.numero || '').length > 5; }));
    if (fronte) {                       // la prima voce porta alla copertina, cioè alla prima pagina del libro
      var li0 = document.createElement('li'), b0 = document.createElement('button');
      b0.type = 'button'; b0.className = 'voce-copertina';
      var n0 = document.createElement('span'); n0.className = 'n';
      var t0 = document.createElement('span'); t0.className = 't'; t0.textContent = 'Cover';
      var p0 = document.createElement('span'); p0.className = 'p'; p0.textContent = '1';
      b0.appendChild(n0); b0.appendChild(t0); b0.appendChild(p0);
      b0.addEventListener('click', function () { chiudi(); vai(-1, 0, 0); segna(); });
      li0.appendChild(b0); lista.appendChild(li0);
    }
    libro.capitoli.forEach(function (cap, i) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      var num = document.createElement('span'); num.className = 'n'; num.textContent = cap.numero || '';
      var tit = document.createElement('span'); tit.className = 't'; tit.textContent = cap.titolo;
      b.appendChild(num); b.appendChild(tit);
      if (cap.pagina) { var pg = document.createElement('span'); pg.className = 'p'; pg.textContent = cap.pagina; b.appendChild(pg); }
      b.addEventListener('click', function () { chiudi(); vai(i, -1, 0); segna(); });
      if (cap.parte) { var pt = document.createElement('div'); pt.className = 'parte'; pt.textContent = cap.parte; li.appendChild(pt); }
      li.appendChild(b); lista.appendChild(li);
    });

    // i momenti chiave: gli stessi della scheda del libro, con la pagina; uno porta a quella scena
    momenti = (window.Scaffale.momentiDi(libro.id) || []).filter(function (m) {
      return m.c >= 0 && m.c < n && m.b >= -1 && m.b < libro.capitoli[m.c].blocchi.length;
    });
    var scene = $('momenti-lista');
    scene.textContent = '';
    momenti.forEach(function (m) {
      var li = document.createElement('li'), b = document.createElement('button');
      b.type = 'button';
      var tit = document.createElement('span'); tit.className = 't'; tit.textContent = m.t;
      var pg = document.createElement('span'); pg.className = 'p'; pg.textContent = m.p;
      b.appendChild(tit); b.appendChild(pg);
      b.addEventListener('click', function () { chiudi(); vai(m.c, m.b, 0); segna(); });
      li.appendChild(b); scene.appendChild(li);
    });
    $('indice-schede').hidden = !momenti.length;
    mostraElenco(elenco);
  }

  // ------------------------------------------------------------ ricerca nel libro
  // Si cerca nel testo di tutti i capitoli, senza badare a maiuscole, accenti e verso delle virgolette.
  function semplice(t) {
    return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
      .replace(/[\u2018\u2019]/g, "'").replace(/[\u201c\u201d]/g, '"').replace(/\u00a0/g, ' ');
  }
  function trova(domanda) {
    var ago = semplice(domanda).replace(/\s+/g, ' ').trim(), esiti = [], totale = 0;
    if (ago.length < 2) return null;
    for (var c = 0; c < n; c++) {
      var bl = libro.capitoli[c].blocchi;
      for (var b = 0; b < bl.length; b++) {
        if (!bl[b]) continue;
        var chiaro = piano(bl[b]), fieno = semplice(chiaro), k = fieno.indexOf(ago);
        while (k >= 0) {
          totale++;
          if (esiti.length < TROVATI) {
            var da = Math.max(0, k - 44), a = Math.min(chiaro.length, k + ago.length + 56);
            if (da > 0) { var sp = chiaro.indexOf(' ', da); if (sp >= 0 && sp < k) da = sp + 1; }
            if (a < chiaro.length) { var su = chiaro.lastIndexOf(' ', a); if (su > k + ago.length) a = su; }
            esiti.push({ c: c, b: b, k: k, l: ago.length, prima: (da > 0 ? '\u2026' : '') + chiaro.slice(da, k),
                         parola: chiaro.slice(k, k + ago.length), dopo: chiaro.slice(k + ago.length, a) + (a < chiaro.length ? '\u2026' : '') });
          }
          k = fieno.indexOf(ago, k + ago.length);
        }
      }
    }
    return { esiti: esiti, totale: totale };
  }
  // Il tratto di testo che va dal carattere k per l caratteri, dentro l'elemento del capoverso.
  function tratto(el, k, l) {
    var w = document.createTreeWalker(el, NodeFilter.SHOW_TEXT, null), nodo, visti = 0, r = document.createRange();
    var iniziato = false, versoPrima = null;
    while ((nodo = w.nextNode())) {
      var verso = nodo.parentNode.closest ? nodo.parentNode.closest('.verso') : null;
      if (versoPrima && verso !== versoPrima) visti += 1;          // fra due versi c'è un a capo, che nel testo vale uno spazio
      versoPrima = verso;
      var lung = nodo.nodeValue.length;
      if (!iniziato && k < visti + lung) { r.setStart(nodo, Math.max(0, k - visti)); iniziato = true; }
      if (iniziato && k + l <= visti + lung) { r.setEnd(nodo, Math.max(0, k + l - visti)); return r; }
      visti += lung;
    }
    return null;
  }
  function evidenzia(r) {
    try { if (window.CSS && window.CSS.highlights && window.Highlight) window.CSS.highlights.set('trovato', new window.Highlight(r)); } catch (e) { /* niente */ }
  }
  function togliEvidenza() {
    try { if (window.CSS && window.CSS.highlights) window.CSS.highlights.delete('trovato'); } catch (e) { /* niente */ }
  }
  function vaiATrovato(e) {
    chiudi();
    vai(e.c, e.b, 0);
    var el = testo.querySelector('.blocco[data-c="' + e.c + '"][data-b="' + e.b + '"]');
    var r = el ? tratto(el, e.k, e.l) : null;
    if (r) {
      salta(window.scrollY + r.getBoundingClientRect().top - Math.round(window.innerHeight * 0.3));
      riempiFondo(); riempiCima(); aggiornaFolio();
      evidenzia(r);
    }
    if (tattile) document.body.classList.add('barra-via');
    segna();
  }
  var dopoTasti = 0;
  function cerca() {
    var lista = $('cerca-lista'), esito = $('cerca-esito'), r = libro ? trova($('cerca-campo').value) : null;
    lista.textContent = '';
    if (!r) { esito.textContent = $('cerca-campo').value.trim() ? 'Type at least two letters.' : ''; return; }
    esito.textContent = !r.totale ? 'Nothing found.'
      : r.totale === 1 ? '1 result'
      : r.totale + ' results' + (r.totale > r.esiti.length ? ', the first ' + r.esiti.length + ' shown' : '');
    r.esiti.forEach(function (e) {
      var li = document.createElement('li'), b = document.createElement('button'), cap = libro.capitoli[e.c];
      b.type = 'button';
      var dove = document.createElement('span'); dove.className = 'dove';
      var pag = paginaDi(e.c, e.b, e.k);
      dove.textContent = (cap.numero ? cap.numero + ' \u00b7 ' : '') + cap.titolo + (pag ? ' \u00b7 p. ' + pag : '');
      var brano = document.createElement('span'); brano.className = 'brano';
      var segno = document.createElement('mark'); segno.textContent = e.parola;
      brano.appendChild(document.createTextNode(e.prima)); brano.appendChild(segno); brano.appendChild(document.createTextNode(e.dopo));
      b.appendChild(dove); b.appendChild(brano);
      b.addEventListener('click', function () { vaiATrovato(e); });
      li.appendChild(b); lista.appendChild(li);
    });
    lista.scrollTop = 0;
  }
  $('cerca-campo').addEventListener('input', function () { clearTimeout(dopoTasti); dopoTasti = setTimeout(cerca, 220); });
  $('cerca-modulo').addEventListener('submit', function (e) {
    e.preventDefault();
    clearTimeout(dopoTasti); cerca();
    try { $('cerca-campo').blur(); } catch (err) { /* niente */ }     // via la tastiera: si vedono i risultati
  });
  $('apri-cerca').addEventListener('click', function () {
    apriPannello('pannello-cerca', this);
    if (aperto && !$('cerca-campo').value) { try { $('cerca-campo').focus(); } catch (e) { /* niente */ } }
  });

  // Sul telefono un tocco sulla pagina fa comparire la barra, e un altro la toglie.
  $('pagina').addEventListener('click', function (e) {
    if (!libro || aperto) return;
    if (e.target && e.target.closest && e.target.closest('button, a, input, label')) return;
    togliEvidenza();
    if (tattile) document.body.classList.toggle('barra-via');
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
        riempiCima();
        aggiornaFolio();
      });
    }
    clearTimeout(attesa);
    attesa = setTimeout(function () { if (libro) { sfoltisci(); segna(); } }, 200);   // a pagina ferma
  }, { passive: true });
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'hidden') segna(); });
  window.addEventListener('pagehide', segna);
  window.addEventListener('resize', function () {
    if (window.innerWidth === larghezza) {             // sul telefono spesso cambia solo l'altezza: il testo non si tocca
      var f = libro && testo.querySelector('.copertina');
      if (f && (!tattile || window.innerHeight > f.offsetHeight)) ricopri();      // non quando la tastiera stringe lo schermo
      return;
    }
    larghezza = window.innerWidth;
    if (libro && pronto && ultimaPos) vai(ultimaPos.c, ultimaPos.b, ultimaPos.f);
  });

  // ------------------------------------------------------------ apertura e chiusura
  // punto: { c, b } capitolo e blocco di un momento della scaletta. Con un punto il libro si apre lì e non al segnalibro.
  // pagineApertura: quello che dà Deposito.apertura, o null. Senza segnalibro il libro si apre sulla copertina.
  function apri(dati, copertina, punto, pagineApertura) {
    libro = dati; n = libro.capitoli.length;
    fronte = pagineApertura && pagineApertura.pagine && pagineApertura.pagine.length ? pagineApertura : null;
    minimo = fronte ? -1 : 0;
    pronto = false; toccato = false; ultimaPos = null; pizzico = null;
    visita = !!(punto && punto.c >= 0 && punto.c < n && punto.b >= -1 && punto.b < libro.capitoli[punto.c].blocchi.length);
    larghezza = window.innerWidth;
    document.title = libro.titolo + (libro.sottotitolo ? ' \u00b7 ' + libro.sottotitolo : '');
    $('barra-titolo').textContent = libro.titolo;
    corpo = aspetto.corpo();           // la grandezza salvata, o quella di partenza per questo schermo
    radice.style.setProperty('--corpo', corpo + 'px');
    cursore.min = CORPO_MIN; cursore.max = CORPO_MAX; cursore.value = Math.round(corpo);
    faiIndice(copertina);
    preparaPagine();
    togliEvidenza();
    $('cerca-campo').value = ''; $('cerca-lista').textContent = ''; $('cerca-esito').textContent = '';

    var p = visita ? { c: punto.c, b: punto.b, f: 0 } : ritrova(memoria.segno(libro.id));
    // Mai cominciato, o lasciato proprio in testa al primo capitolo senza averlo letto: si parte dalla copertina.
    if (!p || (!visita && fronte && p.c === 0 && p.b === -1 && !(p.f > 0.02))) p = fronte ? { c: -1, b: 0, f: 0 } : { c: 0, b: -1, f: 0 };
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
    libro = null; n = 0; pronto = false; pizzico = null; visita = false;
    primo = 0; ultimo = -1; fronte = null; minimo = 0;
    testo.textContent = '';
    pagine = null; folio.hidden = true; togliEvidenza();
    document.body.classList.remove('barra-via', 'copertina-sotto', 'copertina-sopra');
  }

  if ('scrollRestoration' in window.history) window.history.scrollRestoration = 'manual';

  window.Lettura = { apri: apri, chiudi: chiudiLibro };
})();
