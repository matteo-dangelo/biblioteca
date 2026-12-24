/* Biblioteca MDA, scaffale e pagina della saga.

   Lo scaffale: un ripiano per riga, saghe una accanto all'altra finché ci stanno. Ogni saga è il
   suo primo tomo di fronte, con accanto i dorsi numerati degli altri volumi, e sotto la sua
   etichetta sul bordo del ripiano. In cima, se c'è un segnalibro, il libro che si sta leggendo.

   La pagina della saga: tutti i suoi libri su un solo ripiano. Se non entrano nella larghezza
   dello schermo, i tomi si fanno più piccoli (due misure); se non basta, il ripiano scorre di lato.

   Disegna tutto da catalogo.json (strumenti/catalogo.py). */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var catalogo = null;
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
    svg.setAttribute('fill', '#A3232D');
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
  // il segnalibro più recente, in tutta la biblioteca o dentro una saga
  function ultimaLettura(saga) {
    var meglio = null;
    ogniLibro(function (b, s, u) {
      if (saga && s !== saga) return;
      var g = window.Memoria.segno(b.id);
      if (g && (!meglio || String(g.quando || '') > String(meglio.segno.quando || ''))) meglio = { libro: b, saga: s, universo: u, segno: g };
    });
    return meglio;
  }
  function capitolo(g) { return g.capitolo ? (g.numero ? g.numero + '. ' : '') + g.capitolo : ''; }
  function nome(b) { return b.riga1 || b.riga2 || b.titolo; }

  function apriLibro(b) {
    if (b.testo) window.App.vai({ vista: 'lettura', id: b.id });
    else window.App.avvisa('This book is not in the library yet.');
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

  function disegnaScaffale() {
    var corpo = $('scaffale-corpo'), mobile = corpo.parentNode;
    corpo.textContent = '';
    var cs = window.getComputedStyle(mobile);
    var m = { tw: parseFloat(cs.getPropertyValue('--tw')), sw: parseFloat(cs.getPropertyValue('--sw')), st: parseFloat(cs.getPropertyValue('--st')) };
    var larga = function (n, sottile) { return m.tw + (n - 1) * ((sottile ? m.st : m.sw) + 1); };

    var ul = ultimaLettura();
    if (ul) corpo.appendChild(riprendi(ul));

    catalogo.universi.forEach(function (u) {
      if (!u.saghe.length) return;
      var sez = el('section', 'universo u-' + u.sigla);
      var bin = el('div', 'binario tx-rail');
      bin.appendChild(el('h2', 'targa piccola', u.nome));
      bin.appendChild(el('div', 'conto', u.libri + (u.libri === 1 ? ' book' : ' books')));
      sez.appendChild(bin);
      corpo.appendChild(sez);

      // quanto spazio c'è su un ripiano: si misura un ripiano vuoto
      var prova = el('div', 'fondo');
      sez.appendChild(prova);
      var stile = window.getComputedStyle(prova);
      var spazio = parseFloat(stile.columnGap) || 10, W = prova.clientWidth - 2 * (parseFloat(stile.paddingLeft) || 12);
      sez.removeChild(prova);

      // l'etichetta non spezza mai una parola: un'opera di un tomo solo dal titolo fatto di una parola lunga
      // prende un posto largo quanto la sua parola più lunga, con il tomo al centro
      var metro = el('div', 'metro');
      var parole = u.saghe.map(function (s) {
        return s.titolo.split(/\s+/).map(function (p) { var m = el('span', 'etichetta', p); metro.appendChild(m); return m; });
      });
      sez.appendChild(metro);
      var minime = parole.map(function (ps) { return Math.max.apply(null, ps.map(function (m) { return Math.ceil(m.getBoundingClientRect().width); })); });
      sez.removeChild(metro);

      var righe = [], riga = [], usato = 0;
      u.saghe.forEach(function (s, i) {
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
    });
  }

  // ------------------------------------------------------------ saga
  function quanti(s) {
    var n = s.libri.length;
    if (s.raccolta) return maiuscola(parola(n)) + (n === 1 ? ' story' : ' stories');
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
    $('saga-universo').textContent = u.nome;
    var ul = ultimaLettura(s), segnato = null;

    var rip = el('div', 'ripiano-saga scorrevole'), dentro = el('div', 'dentro');
    var fondo = el('div', 'fondo tx-back'), asse = el('div', 'asse volumi tx-plank');
    s.libri.forEach(function (b) {
      var due = b.riga1 && b.riga2;
      var v = bottone('volume', due ? b.riga1 + ': ' + b.riga2 : nome(b));
      v.appendChild(tomo(b.id));
      if (ul && ul.libro === b) { v.appendChild(nastrino(12, 58)); segnato = v; }
      var e = el('div', 'etichetta-volume');
      if (due) e.appendChild(el('div', 'r1', b.riga1));
      e.appendChild(el('div', 'r2', due ? b.riga2 : nome(b)));
      [v, e].forEach(function (x) { x.addEventListener('click', function () { apriLibro(b); }); });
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
    scheda.appendChild(el('h1', '', s.titolo));
    scheda.appendChild(el('div', 'quanti', quanti(s)));
    if (s.presentazione) scheda.appendChild(el('p', '', s.presentazione));
    var da = ul ? ul.libro : (s.raccolta ? null : s.libri[0]);
    if (da) {
      var testo = ul ? 'Continue ' + nome(da) + (ul.segno.numero ? ', chapter ' + ul.segno.numero : '') : 'Start ' + nome(da);
      var apri = el('button', 'apri', testo);
      apri.type = 'button';
      apri.addEventListener('click', function () { apriLibro(da); });
      scheda.appendChild(apri);
    }
    (s.appendici || []).forEach(function (a) {
      var resto = a.titolo.replace(s.titolo, '').replace(/^[\s\u2014\u2013:-]+/, '') || a.titolo;
      scheda.appendChild(el('div', 'appendice', 'Appendix: ' + resto));
    });
    // un'opera di più libri: sotto, il riassunto di ognuno, col nome che lo apre
    if (s.libri.length > 1 && s.libri.some(function (b) { return b.presentazione; })) {
      var elenco = el('div', 'libri-scheda');
      s.libri.forEach(function (b) {
        if (!b.presentazione) return;
        var voce = el('div', 'libro-scheda');
        var titolo = el('button', 'libro-titolo', b.riga1 && b.riga2 ? b.riga1 + ' \u00b7 ' + b.riga2 : nome(b));
        titolo.type = 'button';
        titolo.addEventListener('click', function () { apriLibro(b); });
        voce.appendChild(titolo);
        voce.appendChild(el('p', '', b.presentazione));
        elenco.appendChild(voce);
      });
      scheda.appendChild(elenco);
    }
    sotto.appendChild(scheda);
    corpo.appendChild(sotto);
    return s.titolo;
  }

  window.Scaffale = {
    prepara: function (c) { catalogo = c; },
    mostra: disegnaScaffale,
    mostraSaga: disegnaSaga,            // restituisce il titolo della saga, o '' se non esiste
    haSaga: function (id) { return !!trovaSaga(id); },
    haLibro: function (id) { return !!trovaLibro(id); },
    sagaDelLibro: function (id) { var t = trovaLibro(id); return t ? t.saga.id : ''; }
  };
})();
