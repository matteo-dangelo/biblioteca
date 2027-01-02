/* Biblioteca MDA, scaffale e pagina della saga.

   Lo scaffale mostra un universo alla volta: all'apertura quello predefinito (impostazioni), gli altri
   si raggiungono dalle linguette in cima. Dentro l'universo, due gruppi: le saghe (opere di più libri)
   e i libri singoli, che stanno in un cassetto: si apre e si richiude toccandone il frontale, e resta
   com'è stato lasciato (memoria del dispositivo, un cassetto per universo). Un ripiano per riga, opere
   una accanto all'altra finché ci stanno. Ogni saga è il suo primo tomo di fronte, con accanto i dorsi
   numerati degli altri volumi, e sotto la sua etichetta sul bordo del ripiano. In cima, se in questo
   universo c'è un segnalibro, l'ultimo libro letto di questo universo.

   L'archivio è lo stesso scaffale, con le opere messe via: stessi universi, stessi temi, stessi ripiani. Un'opera
   intera (saga o libro singolo) ci va dalla sua pagina e da lì ritorna; le altre parti dell'app non cambiano: dall'archivio
   si legge come dallo scaffale e i segnalibri restano. Chi ci sta è scritto nella memoria del dispositivo
   (biblioteca.archivio: { id dell'opera: quando }).

   La pagina della saga: tutti i suoi libri su un solo ripiano. Se non entrano nella larghezza
   dello schermo, i tomi si fanno più piccoli (due misure); se non basta, il ripiano scorre di lato.

   Disegna tutto da catalogo.json (strumenti/catalogo.py). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var catalogo = null;
  var corrente = '';                 // l'universo sullo scaffale: all'inizio quello predefinito
  var inArchivio = false;            // si sta guardando l'archivio, non lo scaffale
  var PAROLE = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve',
                'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];

  function romano(n) {
    var v = [[10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I']], out = '';
    v.forEach(function (c) { while (n >= c[0]) { out += c[1]; n -= c[0]; } });
    return out;
  }
  function parola(n) { return n < PAROLE.length ? PAROLE[n] : String(n); }
  function maiuscola(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function el(tag, classe, testo) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo) e.textContent = testo;
    return e;
  }
  function bottone(classe, etichetta) {
    var b = el('button', classe);
    b.type = 'button';
    if (etichetta) b.setAttribute('aria-label', etichetta);
    return b;
  }
  function nastrino(w, h) {
    var ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg'), p = document.createElementNS(ns, 'path');
    svg.setAttribute('class', 'nastrino'); svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('width', w); svg.setAttribute('height', h); svg.setAttribute('viewBox', '0 0 ' + w + ' ' + h);
    p.setAttribute('d', 'M0 0h' + w + 'v' + h + 'l-' + (w / 2) + '-' + Math.round(w * 0.55) + '-' + (w / 2) + ' ' + Math.round(w * 0.55) + 'z');
    svg.appendChild(p);
    return svg;
  }
  function tomo(id) {
    var t = el('span', 'tomo'), img = document.createElement('img');
    img.alt = ''; img.decoding = 'async';
    window.Deposito.copertina(id).then(function (u) { if (u) img.src = u; });
    t.appendChild(img);
    return t;
  }

  // ------------------------------------------------------------ dati
  function ogniLibro(f) {
    catalogo.universi.forEach(function (u) { u.saghe.forEach(function (s) { s.libri.forEach(function (b) { f(b, s, u); }); }); });
  }
  function pieni() { return catalogo.universi.filter(function (u) { return u.saghe.length; }); }
  function universoCorrente() {
    var tutti = pieni(), u = null;
    tutti.forEach(function (x) { if (x.id === corrente) u = x; });
    return u || tutti[0] || null;
  }
  function trovaSaga(id) {
    var t = null;
    catalogo.universi.forEach(function (u) { u.saghe.forEach(function (s) { if (s.id === id) t = { saga: s, universo: u }; }); });
    return t;
  }
  function trovaLibro(id) {
    var t = null;
    ogniLibro(function (b, s, u) { if (b.id === id) t = { libro: b, saga: s, universo: u }; });
    return t;
  }
  // ------------------------------------------------------------ archivio
  var ARCHIVIO = 'biblioteca.archivio';
  function archivio() {
    var a = null;
    try { a = JSON.parse(window.Memoria.leggi(ARCHIVIO)); } catch (e) { a = null; }
    return a && typeof a === 'object' && !Array.isArray(a) ? a : {};
  }
  function archiviata(s) { return !!archivio()[s.id]; }
  function archivia(s, si) {
    var a = archivio();
    if (si) a[s.id] = new Date().toISOString(); else delete a[s.id];
    window.Memoria.scrivi(ARCHIVIO, JSON.stringify(a));
  }
  function opereDi(u, messeVia) { var a = archivio(); return u.saghe.filter(function (s) { return !!a[s.id] === messeVia; }); }
  function quantiLibri(opere) { return opere.reduce(function (t, s) { return t + s.libri.length; }, 0); }
  // In fondo alla pagina di un'opera: la mette in archivio o la riporta sullo scaffale. La pagina resta aperta e il bottone
  // diventa il suo contrario: se è stato uno sbaglio, si torna indietro con un altro tocco.
  function bottoneArchivio(s, stato) {
    var b = el('button', 'metti-via');
    b.type = 'button';
    var metti = function () {
      var si = archiviata(s);
      b.textContent = si ? 'Return to the library' : 'Move to the archive';
      b.dataset.v = si ? 'riporta' : 'archivia';
      stato.hidden = !si;
    };
    metti();
    b.addEventListener('click', function () {
      var si = !archiviata(s);
      archivia(s, si);
      metti();
      window.App.avvisa(si ? s.titolo + ' is now in the archive.' : s.titolo + ' is back in the library.');
    });
    return b;
  }

  // il segnalibro più recente dentro una saga o dentro un universo
  function ultimaLettura(saga, universo) {
    var meglio = null;
    ogniLibro(function (b, s, u) {
      if ((saga && s !== saga) || (universo && (u !== universo || archiviata(s)))) return;      // sullo scaffale non si riprende un'opera messa via
      var g = window.Memoria.segno(b.id);
      if (g && (!meglio || String(g.quando || '') > String(meglio.segno.quando || ''))) meglio = { libro: b, saga: s, universo: u, segno: g };
    });
    return meglio;
  }
  function capitolo(g) { return g.capitolo ? (g.numero ? g.numero + '. ' : '') + g.capitolo : ''; }
  function nome(b) { return b.riga1 || b.riga2 || b.titolo; }

  function apriLibro(b, punto) {      // punto: { c, b } per aprirlo in un momento della scaletta, senza muovere il segnalibro
    if (b.testo) window.App.vai({ vista: 'lettura', id: b.id, punto: punto || null });
    else window.App.avvisa('This book is not in the library yet.');
  }
  // Una saga: più libri, oppure una saga in corso (scaffale.json, «saghe_in_corso») che per ora ne ha uno solo.
  function eSaga(s) { return s.libri.length > 1 || !!s.aperta; }
  // La scheda di un libro: una pagina sua se l'opera è una saga, altrimenti la pagina dell'opera.
  function schedaDi(b, s) { return eSaga(s) ? { vista: 'libro', id: b.id } : { vista: 'saga', id: s.id }; }
  function parteDi(b) { return b.riga1 && b.riga2 ? b.riga1 + ': ' + b.riga2 : nome(b); }
  function riprendeDa(b, g) {           // la scritta del bottone che apre un libro
    return g ? 'Continue ' + nome(b) + (g.numero ? ', chapter ' + g.numero : '') : 'Start ' + nome(b);
  }

  // I momenti chiave di un libro, con la pagina del PDF: ognuno apre il libro in quel punto.
  function scaletta(b) {
    if (!b.scaletta || !b.scaletta.length) return null;
    var pezzo = el('div', 'momenti');
    pezzo.appendChild(el('h2', '', 'Highlights'));
    b.scaletta.forEach(function (m) {
      var riga = el('button', 'momento');
      riga.type = 'button';
      riga.appendChild(el('span', 'mt', m.t));
      riga.appendChild(el('span', 'mp', 'p.\u00a0' + m.p));
      riga.addEventListener('click', function () { apriLibro(b, { c: m.c, b: m.b }); });
      pezzo.appendChild(riga);
    });
    return pezzo;
  }

  // ------------------------------------------------------------ scaffale
  function riprendi(ul) {
    var pezzo = document.createDocumentFragment();
    var f = el('div', 'fondo riprendi tx-back');
    var bt = bottone('riprendi-tomo', 'Continue reading ' + ul.libro.titolo);
    bt.appendChild(tomo(ul.libro.id)); bt.appendChild(nastrino(12, 62));
    var c = bottone('cartiglio tx-paper');
    c.appendChild(el('span', 'k', 'Continue reading'));
    c.appendChild(el('span', 't', ul.libro.titolo));
    if (ul.libro.sottotitolo) c.appendChild(el('span', 's', ul.libro.sottotitolo));
    var cap = capitolo(ul.segno);
    if (cap) c.appendChild(el('span', 'c', cap));
    [bt, c].forEach(function (x) { x.addEventListener('click', function () { apriLibro(ul.libro); }); });
    f.appendChild(bt); f.appendChild(c);
    pezzo.appendChild(f);
    pezzo.appendChild(el('div', 'asse sottile tx-plank'));
    return pezzo;
  }

  function gruppo(v) {
    var s = v.saga, n = s.libri.length;
    var b = bottone('saga', s.titolo + ', ' + n + (s.raccolta ? (n === 1 ? ' story' : ' stories') : (n === 1 ? ' book' : ' books')));
    b.appendChild(tomo(s.libri[0].id));
    for (var i = 2; i <= n; i++) {
      var d = el('span', 'dorso' + (v.sottile ? ' sottile' : ''));
      if (!v.sottile) { d.appendChild(el('span', 'num', romano(i))); d.appendChild(el('span', 'filo')); }
      b.appendChild(d);
    }
    // i dorsi prendono colore e grana dalla copertina del primo volume
    window.Deposito.copertina(s.libri[0].id).then(function (u) { if (u) b.style.setProperty('--cop', 'url("' + u + '")'); });
    b.addEventListener('click', function () { window.App.vai({ vista: 'saga', id: s.id }); });
    return b;
  }

  // Il cassetto dei libri singoli: aperto o chiuso, universo per universo. Chi non l'ha mai toccato lo trova
  // chiuso; in un universo fatto di soli libri singoli lo trova aperto, perché altrimenti lo scaffale sarebbe vuoto.
  var CASSETTI = 'biblioteca.cassetti';
  function cassetti() {
    var c = null;
    try { c = JSON.parse(window.Memoria.leggi(CASSETTI)); } catch (e) { c = null; }
    return c && typeof c === 'object' ? c : {};
  }
  function qualeCassetto(u) { return (inArchivio ? 'archivio:' : '') + u.id; }
  function cassettoAperto(u, daSolo) {
    var c = cassetti(), k = qualeCassetto(u);
    return typeof c[k] === 'boolean' ? c[k] : daSolo;
  }
  function ricordaCassetto(u, aperto) {
    var c = cassetti();
    c[qualeCassetto(u)] = aperto;
    window.Memoria.scrivi(CASSETTI, JSON.stringify(c));
  }

  // Le linguette degli universi: quella in uso è una targa, le altre si toccano per cambiare.
  function linguette(u) {
    var nav = $('universi'), tutti = pieni();
    nav.textContent = '';
    nav.hidden = tutti.length < 2;
    var dentro = el('div', 'dentro');
    tutti.forEach(function (x) {
      var b = bottone('linguetta');
      b.dataset.u = x.id;
      b.appendChild(el('span', x === u ? 'targa piccola' : '', x.nome));
      if (x === u) b.setAttribute('aria-current', 'true');
      b.addEventListener('click', function () {
        if (corrente === x.id) return;
        corrente = x.id;
        window.Aspetto.vedi(x.sigla);
        disegnaScaffale(inArchivio);
      });
      dentro.appendChild(b);
    });
    nav.appendChild(dentro);
    var attiva = nav.querySelector('[aria-current]');
    if (attiva) nav.scrollLeft = attiva.offsetLeft - (nav.clientWidth - attiva.offsetWidth) / 2;
  }

  // I ripiani di un gruppo di opere: una accanto all'altra finché ci stanno, poi a capo.
  function ripiani(sez, opere, m) {
    var larga = function (n, sottile) { return m.tw + (n - 1) * ((sottile ? m.st : m.sw) + 1); };
    // quanto spazio c'è su un ripiano: si misura un ripiano vuoto
    var prova = el('div', 'fondo');
    sez.appendChild(prova);
    var stile = window.getComputedStyle(prova);
    var spazio = parseFloat(stile.columnGap) || 10, W = prova.clientWidth - parseFloat(stile.paddingLeft) - parseFloat(stile.paddingRight);
    sez.removeChild(prova);

    // l'etichetta non spezza mai una parola: un'opera di un tomo solo dal titolo fatto di una parola lunga
    // prende un posto largo quanto la sua parola più lunga, con il tomo al centro
    var metro = el('div', 'metro');
    var parole = opere.map(function (s) {
      return s.titolo.split(/\s+/).map(function (p) { var e = el('span', 'etichetta', p); metro.appendChild(e); return e; });
    });
    sez.appendChild(metro);
    var minime = parole.map(function (ps) { return Math.max.apply(null, ps.map(function (e) { return Math.ceil(e.getBoundingClientRect().width); })); });
    sez.removeChild(metro);

    var righe = [], riga = [], usato = 0;
    opere.forEach(function (s, i) {
      var n = s.libri.length, sottile = !!s.raccolta, w = larga(n, sottile);
      if (w > W && !sottile) { sottile = true; w = larga(n, true); }
      w = Math.min(W, Math.max(w, minime[i]));
      if (riga.length && usato + spazio + w > W) { righe.push(riga); riga = []; usato = 0; }
      usato += (riga.length ? spazio : 0) + w;
      riga.push({ saga: s, w: w, sottile: sottile });
    });
    if (riga.length) righe.push(riga);

    righe.forEach(function (r) {
      var fondo = el('div', 'fondo tx-back'), asse = el('div', 'asse tx-plank');
      r.forEach(function (v) {
        var g = gruppo(v);
        g.style.width = v.w + 'px';
        fondo.appendChild(g);
        var e = el('div', 'etichetta', v.saga.titolo);
        e.style.width = v.w + 'px';
        e.addEventListener('click', function () { window.App.vai({ vista: 'saga', id: v.saga.id }); });
        asse.appendChild(e);
      });
      sez.appendChild(fondo); sez.appendChild(asse);
    });
  }

  // Quando non c'è niente da mostrare: l'archivio ancora vuoto, o un universo finito tutto in archivio.
  function vuoto(u) {
    var fondo = el('div', 'sotto tx-back u-' + u.sigla), c = el('div', 'scheda vuoto tx-paper');
    if (inArchivio) {
      c.appendChild(el('h2', '', 'Nothing here yet'));
      c.appendChild(el('p', '', 'Open a saga or a single book and choose \u201cMove to the archive\u201d at the bottom of its page. It leaves the library and waits here, bookmarks included, until you call it back.'));
    } else {
      c.appendChild(el('h2', '', 'This shelf is empty'));
      c.appendChild(el('p', '', 'Everything from ' + u.nome + ' is in the archive.'));
      var b = el('button', 'apri', 'Open the archive');
      b.type = 'button';
      b.addEventListener('click', function () { window.App.vai({ vista: 'archivio' }); });
      c.appendChild(b);
    }
    fondo.appendChild(c);
    return fondo;
  }

  function disegnaScaffale(messeVia) {
    inArchivio = !!messeVia;
    var corpo = $('scaffale-corpo'), mobile = corpo.parentNode;
    $('scaffale-nome').textContent = inArchivio ? 'Archive' : 'Biblioteca MDA';
    $('apri-archivio').hidden = inArchivio; $('archivio-indietro').hidden = !inArchivio;
    $('vista-scaffale').classList.toggle('archivio', inArchivio);
    corpo.textContent = '';
    var u = universoCorrente();
    if (!u) { $('universi').hidden = true; return; }
    corrente = u.id;
    linguette(u);
    var cs = window.getComputedStyle(mobile);
    var m = { tw: parseFloat(cs.getPropertyValue('--tw')), sw: parseFloat(cs.getPropertyValue('--sw')), st: parseFloat(cs.getPropertyValue('--st')) };

    var ul = inArchivio ? null : ultimaLettura(null, u);
    if (ul) corpo.appendChild(riprendi(ul));

    // le saghe da una parte, i libri singoli dall'altra
    var opere = opereDi(u, inArchivio);
    if (!opere.length) { corpo.appendChild(vuoto(u)); return; }
    var saghe = opere.filter(eSaga);
    var singoli = opere.filter(function (s) { return !eSaga(s); });
    var raccolte = saghe.some(function (s) { return s.raccolta; });
    [{ id: 'saghe', nome: raccolte ? 'Sagas and collections' : 'Sagas', opere: saghe,
       conto: saghe.length + (saghe.length === 1 ? ' saga' : ' sagas') + ' \u00b7 ' + quantiLibri(saghe) + ' books' },
     { id: 'singoli', nome: 'Single books', opere: singoli,
       conto: singoli.length + (singoli.length === 1 ? ' book' : ' books') }
    ].forEach(function (g) {
      if (!g.opere.length) return;
      var sez = el('section', 'universo gruppo-' + g.id + ' u-' + u.sigla);
      var bin = el('div', 'binario tx-rail');
      bin.appendChild(el('h2', 'targa piccola', g.nome));
      bin.appendChild(el('div', 'conto', g.conto));
      sez.appendChild(bin);
      corpo.appendChild(sez);
      if (g.id !== 'singoli') { ripiani(sez, g.opere, m); return; }

      // i libri singoli: il binario è il frontale di un cassetto, i ripiani stanno dentro
      var aperto = cassettoAperto(u, inArchivio || !saghe.length);      // in archivio si trova aperto: ci si va per cercare qualcosa
      var maniglia = bottone('maniglia'), dentro = el('div', 'cassetto-dentro'), vano = el('div', 'cassetto-vano');
      maniglia.appendChild(el('i'));
      vano.id = 'cassetto-singoli';
      maniglia.setAttribute('aria-controls', vano.id);
      vano.appendChild(dentro);
      bin.appendChild(maniglia);
      sez.appendChild(vano);
      sez.classList.add('cassetto');
      var metti = function () {
        sez.classList.toggle('aperto', aperto);
        maniglia.setAttribute('aria-expanded', String(aperto));
        maniglia.setAttribute('aria-label', (aperto ? 'Close ' : 'Open ') + g.nome + ', ' + g.conto);
      };
      metti();
      bin.addEventListener('click', function () { aperto = !aperto; metti(); ricordaCassetto(u, aperto); });
      ripiani(dentro, g.opere, m);
    });
  }

  // ------------------------------------------------------------ saga
  function quanti(s) {
    var n = s.libri.length;
    if (s.raccolta) return maiuscola(parola(n)) + (n === 1 ? ' story' : ' stories');
    if (s.aperta) return 'A saga in progress \u00b7 ' + parola(n) + (n === 1 ? ' book' : ' books') + ' so far';
    if (s.numerata) return 'A saga in ' + parola(n) + ' books';
    if (n === 1) {                     // opera singola: il suo sottotitolo, se dice qualcosa in più dell'etichetta
      var b = s.libri[0];
      return b.sottotitolo && b.sottotitolo !== b.riga2 ? b.sottotitolo : 'One book';
    }
    return maiuscola(parola(n)) + ' books';
  }

  function disegnaSaga(id) {
    var t = trovaSaga(id);
    if (!t) return '';
    var s = t.saga, u = t.universo, corpo = $('saga-corpo');
    corpo.textContent = '';
    corpo.className = 'u-' + u.sigla;
    corrente = u.id;                   // tornando allo scaffale si ritrova questo universo
    $('saga-universo').textContent = u.nome;
    $('saga-indietro').setAttribute('aria-label', archiviata(s) ? 'Back to the archive' : 'Back to the library');
    var ul = ultimaLettura(s), segnato = null, piu = eSaga(s);

    var rip = el('div', 'ripiano-saga scorrevole'), dentro = el('div', 'dentro');
    var fondo = el('div', 'fondo tx-back'), asse = el('div', 'asse volumi tx-plank');
    s.libri.forEach(function (b) {
      var due = b.riga1 && b.riga2;
      var v = bottone('volume', parteDi(b));
      v.appendChild(tomo(b.id));
      if (ul && ul.libro === b) { v.appendChild(nastrino(12, 58)); segnato = v; }
      var e = el('div', 'etichetta-volume');
      if (due) e.appendChild(el('div', 'r1', b.riga1));
      e.appendChild(el('div', 'r2', due ? b.riga2 : nome(b)));
      // un libro solo: lo si apre, la sua scheda è questa pagina; più libri: ognuno ha la sua
      [v, e].forEach(function (x) { x.addEventListener('click', function () { if (piu) window.App.vai(schedaDi(b, s)); else apriLibro(b); }); });
      fondo.appendChild(v); asse.appendChild(e);
    });
    dentro.appendChild(fondo); dentro.appendChild(asse);
    rip.appendChild(dentro);
    corpo.appendChild(rip);
    // tomi grandi; se non entrano, più piccoli; se ancora non entrano, i più piccoli e il ripiano scorre
    var stretto = function () { return rip.scrollWidth > rip.clientWidth + 1; };
    if (stretto()) rip.classList.add('piccolo');
    if (stretto()) { rip.classList.remove('piccolo'); rip.classList.add('minimo'); }
    if (segnato && rip.scrollWidth > rip.clientWidth + 1) {
      rip.scrollLeft = segnato.offsetLeft - (rip.clientWidth - segnato.offsetWidth) / 2;
    }

    var sotto = el('div', 'sotto tx-back'), scheda = el('div', 'scheda tx-paper');
    var messa = el('div', 'sopra', 'In the archive');
    scheda.appendChild(messa);
    scheda.appendChild(el('h1', '', s.titolo));
    scheda.appendChild(el('div', 'quanti', quanti(s)));
    if (s.presentazione) scheda.appendChild(el('p', '', s.presentazione));
    var da = ul ? ul.libro : (s.raccolta ? null : s.libri[0]);
    if (da) {
      var apri = el('button', 'apri', riprendeDa(da, ul && ul.segno));
      apri.type = 'button';
      apri.addEventListener('click', function () { apriLibro(da); });
      scheda.appendChild(apri);
    }
    (s.appendici || []).forEach(function (a) {
      var resto = a.titolo.replace(s.titolo, '').replace(/^[\s\u2014\u2013:-]+/, '') || a.titolo;
      scheda.appendChild(el('div', 'appendice', 'Appendix: ' + resto));
    });
    if (!piu) {                        // un libro solo: i suoi momenti chiave stanno qui
      var momenti = scaletta(s.libri[0]);
      if (momenti) scheda.appendChild(momenti);
    }
    scheda.appendChild(bottoneArchivio(s, messa));
    sotto.appendChild(scheda);
    corpo.appendChild(sotto);
    return s.titolo;
  }

  // ------------------------------------------------------------ scheda di un libro (opere di più libri)
  function disegnaLibro(id) {
    var t = trovaLibro(id);
    if (!t) return '';
    var b = t.libro, s = t.saga, u = t.universo, corpo = $('saga-corpo');
    corpo.textContent = '';
    corpo.className = 'u-' + u.sigla;
    corrente = u.id;
    $('saga-universo').textContent = u.nome;
    $('saga-indietro').setAttribute('aria-label', 'Back to ' + s.titolo);
    var segno = window.Memoria.segno(b.id), due = b.riga1 && b.riga2;

    var rip = el('div', 'ripiano-saga solo'), dentro = el('div', 'dentro');
    var fondo = el('div', 'fondo tx-back'), asse = el('div', 'asse volumi tx-plank');
    var v = bottone('volume', 'Open ' + parteDi(b));
    v.appendChild(tomo(b.id));
    if (segno) v.appendChild(nastrino(12, 58));
    v.addEventListener('click', function () { apriLibro(b); });
    fondo.appendChild(v);
    dentro.appendChild(fondo); dentro.appendChild(asse);
    rip.appendChild(dentro);
    corpo.appendChild(rip);

    var sotto = el('div', 'sotto tx-back'), scheda = el('div', 'scheda scheda-libro tx-paper');
    var titolo = due ? b.riga2 : nome(b), sopra = due ? s.titolo + ' \u00b7 ' + b.riga1 : (s.titolo !== titolo ? s.titolo : '');
    if (sopra) scheda.appendChild(el('div', 'sopra', sopra));
    scheda.appendChild(el('h1', '', titolo));
    if (b.pagine) scheda.appendChild(el('div', 'quanti', b.pagine + ' pages'));
    if (b.presentazione) scheda.appendChild(el('p', '', b.presentazione));
    var apri = el('button', 'apri', riprendeDa(b, segno));
    apri.type = 'button';
    apri.addEventListener('click', function () { apriLibro(b); });
    scheda.appendChild(apri);
    var momenti = scaletta(b);
    if (momenti) scheda.appendChild(momenti);
    sotto.appendChild(scheda);
    corpo.appendChild(sotto);
    return s.titolo + ' \u00b7 ' + parteDi(b);
  }

  window.Scaffale = {
    prepara: function (c) {
      catalogo = c;
      corrente = window.Aspetto.universo();
      var u = universoCorrente();
      if (u) window.Aspetto.ricordaSigla(u.sigla);     // così al prossimo avvio il tema dell'universo c'è dal primo disegno
    },
    universi: function () { return pieni().map(function (u) { return { id: u.id, nome: u.nome, sigla: u.sigla, libri: quantiLibri(opereDi(u, false)) }; }); },      // libri: quelli sullo scaffale
    vaiUniverso: function (id) { corrente = id; },
    // la sigla dell'universo che una vista fa vedere: serve ai temi «per universo»
    siglaDi: function (s) {
      var t = s.vista === 'saga' ? trovaSaga(s.id) : (s.vista === 'libro' || s.vista === 'lettura') ? trovaLibro(s.id) : null;
      var u = t ? t.universo : universoCorrente();
      return u ? u.sigla : '';
    },
    momentiDi: function (id) { var t = trovaLibro(id); return t && t.libro.scaletta ? t.libro.scaletta : []; },
    mostra: disegnaScaffale,            // mostra(true): l'archivio
    inArchivio: function (id) { var t = trovaSaga(id); return !!t && archiviata(t.saga); },
    mostraSaga: disegnaSaga,            // restituisce il titolo della saga, o '' se non esiste
    haSaga: function (id) { return !!trovaSaga(id); },
    mostraLibro: disegnaLibro,          // la scheda di un libro: restituisce «Saga · Libro», o '' se non esiste
    haLibro: function (id) { return !!trovaLibro(id); },
    schedaDelLibro: function (id) { var t = trovaLibro(id); return t ? schedaDi(t.libro, t.saga) : null; },   // dove sta la sua scheda
    sagaDelLibro: function (id) { var t = trovaLibro(id); return t ? t.saga.id : ''; }
  };
})();
