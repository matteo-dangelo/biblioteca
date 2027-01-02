/* Biblioteca MDA, la pagina delle impostazioni.

   Quattro schede: con quale universo si apre la biblioteca; se l'aspetto è uno per tutti o uno per universo
   (e allora di quale si sta scegliendo); il tema (quelli pronti e, sotto, i pezzi di cui è fatto: chiaro o
   scuro, sfondo, carta, accento); il testo (caratteri, righe, allineamento), con un saggio di pagina che resta
   in vista mentre si sceglie. La grandezza non sta qui: si cambia leggendo (due dita, o «Aa»).
   Ogni scheda si apre e si chiude dal suo titolo; chiusa, dice la scelta in vigore. Alla prima volta sono tutte
   chiuse, poi restano come sono state lasciate (biblioteca.schede).
   Le scelte e i loro valori stanno in aspetto.js; qui si disegnano soltanto. La pagina stessa è fatta
   di carta e di sfondo: ogni scelta si vede subito. */
(function () {
  'use strict';

  var $ = function (id) { return document.getElementById(id); };
  var A = window.Aspetto;
  var aggiorna = [];               // che cosa ridisegnare quando l'aspetto cambia

  function el(tag, classe, testo) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (testo) e.textContent = testo;
    return e;
  }
  function bottone(classe, testo) {
    var b = el('button', classe, testo);
    b.type = 'button';
    return b;
  }
  var SCHEDE = 'biblioteca.schede';
  function schede() {
    var c = null;
    try { c = JSON.parse(window.Memoria.leggi(SCHEDE)); } catch (e) { c = null; }
    return c && typeof c === 'object' ? c : {};
  }
  // valore(): la scelta in vigore, scritta accanto al titolo quando la scheda è chiusa. Restituisce la scheda; dentro: s.dentro
  function scheda(id, titolo, nota, valore) {
    var s = el('section', 'scheda tx-paper'), h = el('h2'), testa = bottone('scheda-testa'), dentro = el('div', 'scheda-dentro');
    var v = el('span', 'valore'), aperta = schede()[id] === true;
    s.id = 'scheda-' + id; dentro.id = 'scheda-dentro-' + id;
    testa.setAttribute('aria-controls', dentro.id);
    testa.appendChild(el('span', 'nome', titolo)); testa.appendChild(v);
    var punta = el('i'); punta.setAttribute('aria-hidden', 'true'); testa.appendChild(punta);
    h.appendChild(testa); s.appendChild(h);
    if (nota) dentro.appendChild(el('p', 'nota', nota));
    s.appendChild(dentro);
    function metti() {
      testa.setAttribute('aria-expanded', String(aperta));
      dentro.hidden = !aperta; v.textContent = valore(); v.hidden = aperta;
    }
    testa.addEventListener('click', function () {
      aperta = !aperta; metti();
      var c = schede(); c[id] = aperta;
      window.Memoria.scrivi(SCHEDE, JSON.stringify(c));
    });
    metti();
    aggiorna.push(metti);
    s.dentro = dentro;
    return s;
  }
  function pezzo(dentro, titolo, chiave, classe) {
    dentro.appendChild(el('h3', '', titolo));
    var g = el('div', classe);
    g.setAttribute('role', 'group'); g.setAttribute('aria-label', titolo);
    dentro.appendChild(g);
    A.gruppo(chiave, g);
    return g;
  }

  // ------------------------------------------------------------ l'universo con cui si apre
  function universi(dentro) {
    var lista = el('div', 'scelte colonna');
    lista.setAttribute('role', 'group'); lista.setAttribute('aria-label', 'Opening universe');
    dentro.appendChild(lista);
    function disegna() {
      var tutti = window.Scaffale.universi(), scelto = A.universo();
      if (!tutti.some(function (u) { return u.id === scelto; })) scelto = tutti.length ? tutti[0].id : '';
      lista.textContent = '';
      tutti.forEach(function (u) {
        var b = bottone('scelta larga');
        b.dataset.v = u.id;
        b.setAttribute('aria-pressed', String(u.id === scelto));
        b.appendChild(el('span', 'nome', u.nome));
        b.appendChild(el('span', 'quanti', u.libri + (u.libri === 1 ? ' book' : ' books')));
        b.addEventListener('click', function () { window.Scaffale.vaiUniverso(u.id); A.vedi(u.sigla); A.scegliUniverso(u.id, u.sigla); });
        lista.appendChild(b);
      });
    }
    disegna();
    aggiorna.push(disegna);
  }

  // ------------------------------------------------------------ un aspetto per tutti, o uno per universo
  // Separati, le linguette dicono di quale universo è l'aspetto che si sta scegliendo: la pagina intera lo mostra.
  function nomeQui() {
    var n = '';
    window.Scaffale.universi().forEach(function (u) { if (u.sigla === A.qui()) n = u.nome; });
    return n;
  }
  function ambito(dentro) {
    var due = el('div', 'scelte colonna'), resto = el('div');
    due.setAttribute('role', 'group'); due.setAttribute('aria-label', 'These choices apply to');
    due.id = 'imp-ambito'; resto.id = 'imp-universi';
    dentro.appendChild(due); dentro.appendChild(resto);
    function disegna() {
      due.textContent = ''; resto.textContent = '';
      [[false, 'One look for every universe'], [true, 'Each universe has its own look']].forEach(function (x) {
        var b = bottone('scelta');
        b.dataset.v = x[0] ? 'uno' : 'tutti';
        b.setAttribute('aria-pressed', String(A.separa() === x[0]));
        b.appendChild(el('span', 'nome', x[1]));
        b.addEventListener('click', function () { A.mettiSepara(x[0]); });
        due.appendChild(b);
      });
      if (!A.separa()) return;
      resto.appendChild(el('h3', '', 'You are now choosing for'));
      var g = el('div', 'scelte universi-imp');
      g.setAttribute('role', 'group'); g.setAttribute('aria-label', 'You are now choosing for');
      window.Scaffale.universi().forEach(function (u) {
        var b = bottone('scelta');
        b.dataset.v = u.sigla;
        b.setAttribute('aria-pressed', String(u.sigla === A.qui()));
        b.appendChild(el('span', 'nome', u.nome));
        b.addEventListener('click', function () { A.vedi(u.sigla); });
        g.appendChild(b);
      });
      resto.appendChild(g);
    }
    disegna();
    aggiorna.push(disegna);
  }
  // in testa a una scheda: per chi valgono le sue scelte, quando ogni universo ha le sue
  function perChi(dentro) {
    var p = el('p', 'per-chi');
    dentro.insertBefore(p, dentro.firstChild);
    function disegna() { p.hidden = !A.separa(); p.textContent = 'For ' + nomeQui(); }
    disegna();
    aggiorna.push(disegna);
  }
  function conChi(t) { return A.separa() ? nomeQui() + ': ' + t : t; }
  function menu(dentro, titolo, chiave) {
    var g = el('div', 'menu-caratteri');
    g.id = 'imp-' + chiave;
    dentro.appendChild(g);
    A.elenco(chiave, g, titolo);
  }

  // ------------------------------------------------------------ i temi pronti
  function temi(dentro) {
    var griglia = el('div', 'temi');
    griglia.setAttribute('role', 'group'); griglia.setAttribute('aria-label', 'Ready-made themes');
    dentro.appendChild(griglia);
    function disegna() {
      var attivo = A.temaAttivo();
      griglia.textContent = '';
      A.TEMI.forEach(function (t) {
        var b = bottone('tema');
        b.dataset.v = t.id;
        b.setAttribute('aria-pressed', String(t.id === attivo));
        var vista = el('span', 'anteprima');
        t.campione.forEach(function (c) {       // banco, carta, inchiostro, accento
          var striscia = el('span', 'striscia'), foglio = el('span', 'foglio');
          striscia.style.background = c[0];
          foglio.style.background = c[1];
          var rubrica = el('i'), riga1 = el('i'), riga2 = el('i');
          rubrica.style.background = c[3]; riga1.style.background = c[2]; riga2.style.background = c[2];
          foglio.appendChild(rubrica); foglio.appendChild(riga1); foglio.appendChild(riga2);
          striscia.appendChild(foglio);
          vista.appendChild(striscia);
        });
        b.appendChild(vista);
        b.appendChild(el('span', 'nome', t.nome));
        b.addEventListener('click', function () { A.scegliTema(t.id); });
        griglia.appendChild(b);
      });
    }
    disegna();
    aggiorna.push(disegna);
  }

  // ------------------------------------------------------------ il saggio
  // Un saggio di pagina: righe scritte per questo, non prese da un libro. Sta sopra i comandi del testo e resta fermo mentre si scorre.
  function saggio(dentro) {
    var s = el('div', 'saggio');
    s.setAttribute('aria-label', 'Sample of the text');
    s.appendChild(el('div', 'numero', 'I'));
    s.appendChild(el('div', 'titolo', 'The Road to the River'));
    var p1 = el('p', 'primo'), p2 = el('p');
    p1.appendChild(document.createTextNode('The road ran on beyond the last houses, and for a long while nobody spoke. '));
    p1.appendChild(el('i', '', 'It was late in the year;'));
    p1.appendChild(document.createTextNode(' the light went early, and the wind came down off the hills with rain in it.'));
    p2.textContent = '\u201cWe should have left at noon,\u201d she said at last. Nobody answered her, and the cart rolled on towards the river.';
    s.appendChild(p1); s.appendChild(p2);
    dentro.appendChild(s);
    return s;
  }

  function disegna() {
    var corpo = $('impostazioni-corpo');
    corpo.textContent = '';
    aggiorna = [];
    var imp = el('div', 'imp');

    var nomeDi = function (voci, id) { var n = ''; voci.forEach(function (v) { if (v.id === id) n = v.nome; }); return n; };
    var casa = scheda('apertura', 'Opening shelf', 'The library opens on this universe. The others stay one tap away, at the top of the shelf.', function () {
      var tutti = window.Scaffale.universi();
      return nomeDi(tutti, A.universo()) || (tutti.length ? tutti[0].nome : '');
    });
    universi(casa.dentro);
    imp.appendChild(casa);

    var chi = scheda('ambito', 'One look or three', 'Theme, page, fonts, size and lines can be the same everywhere, or belong to one universe only.', function () {
      return A.separa() ? 'One for each universe' : 'The same everywhere';
    });
    ambito(chi.dentro);
    imp.appendChild(chi);

    var tema = scheda('tema', 'Theme', 'Pick a ready-made look, then change any part of it.', function () { return conChi(nomeDi(A.TEMI, A.temaAttivo()) || 'Your own mix'); });
    perChi(tema.dentro);
    temi(tema.dentro);
    pezzo(tema.dentro, 'Light or dark', 'modo', 'scelte');
    pezzo(tema.dentro, 'Background', 'sfondo', 'campioni');
    pezzo(tema.dentro, 'Page', 'carta', 'campioni');
    pezzo(tema.dentro, 'Accent colour', 'accento', 'campioni');
    imp.appendChild(tema);

    var testo = scheda('testo', 'Text', 'Pinch the page while you read, or open \u201cAa\u201d, to change the size.', function () { return conChi(nomeDi(A.VOCI.carattere, A.stato().carattere)); });
    perChi(testo.dentro);
    var esempio = saggio(testo.dentro);
    menu(testo.dentro, 'Font', 'carattere');
    menu(testo.dentro, 'Chapter titles', 'titoli');
    // aperto un elenco, il saggio sale in cima allo schermo e l'elenco gli sta subito sotto
    testo.dentro.addEventListener('click', function (e) {
      var b = e.target.closest ? e.target.closest('.apri-elenco') : null;
      if (b && b.getAttribute('aria-expanded') === 'true') {
        var su = $('vista-impostazioni').querySelector('.cornice').getBoundingClientRect().height + esempio.getBoundingClientRect().height + 8;
        window.scrollBy(0, b.getBoundingClientRect().top - su);
      }
    });
    pezzo(testo.dentro, 'Line spacing', 'interlinea', 'scelte');
    pezzo(testo.dentro, 'Alignment', 'allinea', 'scelte');
    imp.appendChild(testo);

    var capo = bottone('da-capo');
    var scritta = function () { capo.textContent = 'Back to the original look' + (A.separa() ? ', for ' + nomeQui() : ''); };
    scritta(); aggiorna.push(scritta);
    capo.addEventListener('click', A.daCapo);
    imp.appendChild(capo);
    corpo.appendChild(imp);
  }

  A.ascolta(null, function () { aggiorna.forEach(function (f) { f(); }); });

  window.Impostazioni = { mostra: disegna };
})();
