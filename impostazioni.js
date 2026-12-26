/* Biblioteca MDA, la pagina delle impostazioni.

   Tre schede: con quale universo si apre la biblioteca; il tema (quelli pronti e, sotto, i pezzi di cui
   è fatto: chiaro o scuro, sfondo, carta, accento); il testo (carattere, grandezza, righe).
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
  function scheda(titolo, nota) {
    var s = el('section', 'scheda tx-paper');
    s.appendChild(el('h2', '', titolo));
    if (nota) s.appendChild(el('p', 'nota', nota));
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

  // ------------------------------------------------------------ la grandezza del testo
  function grandezza(dentro) {
    dentro.appendChild(el('h3', '', 'Size'));
    var riga = el('div', 'riga-corpo');
    var meno = bottone('passo', 'A'), piu = bottone('passo grande', 'A'), cursore = el('input');
    meno.setAttribute('aria-label', 'Smaller text'); piu.setAttribute('aria-label', 'Larger text');
    cursore.type = 'range'; cursore.min = A.CORPO_MIN; cursore.max = A.CORPO_MAX; cursore.step = 1;
    cursore.className = 'cursore'; cursore.id = 'imp-cursore';
    cursore.setAttribute('aria-label', 'Text size');
    cursore.value = Math.round(A.corpo());
    function metti(px) { cursore.value = Math.round(A.mettiCorpo(px, true)); }
    cursore.addEventListener('input', function () { A.mettiCorpo(+cursore.value, false); });
    cursore.addEventListener('change', function () { metti(+cursore.value); });
    meno.addEventListener('click', function () { metti(+cursore.value - 1); });
    piu.addEventListener('click', function () { metti(+cursore.value + 1); });
    riga.appendChild(meno); riga.appendChild(cursore); riga.appendChild(piu);
    dentro.appendChild(riga);
  }

  // Un saggio di pagina: righe scritte per questo, non prese da un libro.
  function saggio(dentro) {
    var s = el('div', 'saggio');
    s.setAttribute('aria-label', 'Sample of the text');
    s.appendChild(el('div', 'numero', 'Chapter One'));
    var p1 = el('p', 'primo'), p2 = el('p');
    p1.appendChild(document.createTextNode('The road ran on beyond the last houses, and for a long while nobody spoke. '));
    p1.appendChild(el('i', '', 'It was late in the year;'));
    p1.appendChild(document.createTextNode(' the light went early, and the wind came down off the hills with rain in it.'));
    p2.textContent = '\u201cWe should have left at noon,\u201d she said at last. Nobody answered her, and the cart rolled on towards the river.';
    s.appendChild(p1); s.appendChild(p2);
    dentro.appendChild(s);
  }

  function disegna() {
    var corpo = $('impostazioni-corpo');
    corpo.textContent = '';
    aggiorna = [];
    var imp = el('div', 'imp');

    var casa = scheda('Opening shelf', 'The library opens on this universe. The others stay one tap away, at the top of the shelf.');
    universi(casa);
    imp.appendChild(casa);

    var tema = scheda('Theme', 'Pick a ready-made look, then change any part of it.');
    temi(tema);
    pezzo(tema, 'Light or dark', 'modo', 'scelte');
    pezzo(tema, 'Background', 'sfondo', 'campioni');
    pezzo(tema, 'Page', 'carta', 'campioni');
    pezzo(tema, 'Accent colour', 'accento', 'campioni');
    imp.appendChild(tema);

    var testo = scheda('Text', 'The same settings are under \u201cAa\u201d while you read.');
    pezzo(testo, 'Font', 'carattere', 'scelte colonna');
    grandezza(testo);
    pezzo(testo, 'Line spacing', 'interlinea', 'scelte');
    pezzo(testo, 'Alignment', 'allinea', 'scelte');
    saggio(testo);
    imp.appendChild(testo);

    var capo = bottone('da-capo', 'Back to the original look');
    capo.addEventListener('click', function () {
      A.daCapo();
      var c = $('imp-cursore');
      if (c) c.value = Math.round(A.corpo());
    });
    imp.appendChild(capo);
    corpo.appendChild(imp);
  }

  A.ascolta(null, function () { aggiorna.forEach(function (f) { f(); }); });

  window.Impostazioni = { mostra: disegna };
})();
