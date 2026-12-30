/* Biblioteca MDA, l'aspetto: tema, sfondo, carta, accento, carattere, righe.

   Ogni scelta è un pezzo a sé e resta nella memoria del dispositivo (biblioteca.aspetto). I temi pronti
   sono combinazioni di pezzi: sceglierne uno li imposta tutti insieme, poi ognuno si può cambiare.
   Qui le scelte si leggono, si scrivono su <html> (attributi e variabili: i colori stanno in temi.css)
   e si offrono a chi disegna i comandi: la pagina delle impostazioni e il pannello «Aa» del libro.

   Lo stesso lavoro di applica() lo fa, in piccolo, lo script in cima a index.html, perché l'aspetto
   sia quello giusto dal primo disegno: se cambia uno, cambia l'altro. */
(function () {
  'use strict';

  var radice = document.documentElement;
  var memoria = window.Memoria;
  var CHIAVE = 'biblioteca.aspetto', CHIAVE_CORPO = 'biblioteca.corpo';

  // scala: l'altezza della x cambia da un carattere all'altro; così alla stessa grandezza si leggono uguali
  var CARATTERI = [
    { id: 'garamond', nome: 'EB Garamond', pila: "'EB Garamond', Georgia, 'Times New Roman', serif", scala: 1 },
    { id: 'literata', nome: 'Literata', pila: "'Literata', Georgia, 'Times New Roman', serif", scala: 0.87 },
    { id: 'source', nome: 'Source Serif', pila: "'Source Serif 4', Georgia, 'Times New Roman', serif", scala: 0.9 },
    { id: 'lora', nome: 'Lora', pila: "'Lora', Georgia, 'Times New Roman', serif", scala: 0.89 },
    { id: 'atkinson', nome: 'Atkinson Hyperlegible', pila: "'Atkinson Hyperlegible Next', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif", scala: 0.87 }
  ];
  var TRE = 'conic-gradient(from 210deg, ';
  var VOCI = {
    modo: [{ id: 'chiaro', nome: 'Light' }, { id: 'scuro', nome: 'Dark' }, { id: 'auto', nome: 'Auto' }],
    // legno: la biblioteca di partenza; tinta: superfici piane che seguono chiaro o scuro; gli altri sono sempre scuri
    sfondo: [
      { id: 'legno', nome: 'Wood', c: '#5A3A20 url(texture/plank.jpg) center/160px 100%' },
      { id: 'tinta', nome: 'Plain', c: 'linear-gradient(135deg, #F3EFE6 0 50%, #131314 50%)' },
      { id: 'cuoio', nome: 'Leather', c: '#2A1B12' },
      { id: 'panno', nome: 'Baize', c: '#123524' },
      { id: 'blu', nome: 'Midnight', c: '#0C1322' },
      { id: 'ardesia', nome: 'Slate', c: '#252C34' },
      { id: 'nero', nome: 'Black', c: '#000000' },
      { id: 'universo', nome: 'By universe', c: TRE + '#11171D 0 33.3%, #0A1F18 0 66.6%, #0E2747 0)' }
    ],
    cartaChiara: [
      { id: 'pergamena', nome: 'Parchment', c: '#EEE3CC url(texture/paper.jpg) center/64px' },
      { id: 'crema', nome: 'Cream', c: '#F4ECD9' },
      { id: 'bianca', nome: 'White', c: '#FBFAF7' },
      { id: 'seppia', nome: 'Sepia', c: '#E6D3AE' },
      { id: 'universo', nome: 'By universe', c: TRE + '#F4F1EA 0 33.3%, #E9E9E5 0 66.6%, #EEE8D2 0)' }
    ],
    cartaScura: [
      { id: 'notte', nome: 'Night', c: '#1F1914' },
      { id: 'grafite', nome: 'Graphite', c: '#1D1E21' },
      { id: 'blu', nome: 'Ink blue', c: '#101827' },
      { id: 'nera', nome: 'Black', c: '#000000' },
      { id: 'universo', nome: 'By universe', c: TRE + '#10151A 0 33.3%, #101A17 0 66.6%, #0B1524 0)' }
    ],
    accento: [
      { id: 'universo', nome: 'By universe', c: TRE + '#8E1B1B 0 33.3%, #1F5138 0 66.6%, #1E4E8C 0)' },
      { id: 'rosso', nome: 'Oxblood', c: '#7A211B' },
      { id: 'ottone', nome: 'Brass', c: '#8A6A2A' },
      { id: 'verde', nome: 'Forest', c: '#1F5138' },
      { id: 'blu', nome: 'Navy', c: '#1E3F73' },
      { id: 'prugna', nome: 'Plum', c: '#5B2A5E' },
      { id: 'ardesia', nome: 'Slate', c: '#2F3A45' }
    ],
    carattere: CARATTERI,
    interlinea: [{ id: 'stretta', nome: 'Tight', v: 1.4 }, { id: 'normale', nome: 'Normal', v: 1.55 }, { id: 'larga', nome: 'Loose', v: 1.75 }],
    allinea: [{ id: 'sinistra', nome: 'Left' }, { id: 'giustificato', nome: 'Justified' }]
  };
  // I temi pronti: l'aspetto, non il testo (carattere, grandezza e righe restano quelli scelti).
  // Di ognuno: i pezzi che imposta e i colori del suo campione nelle impostazioni (banco, carta, inchiostro, accento).
  var TEMI = [
    { id: 'legno', nome: 'Wooden library', v: { sfondo: 'legno', modo: 'chiaro', cartaChiara: 'pergamena', cartaScura: 'notte', accento: 'universo' },
      campione: [['#5A3A20 url(texture/plank.jpg) center/320px 100%', '#EEE3CC', '#2B2118', '#7A211B']] },
    { id: 'sera', nome: 'Library at night', v: { sfondo: 'legno', modo: 'scuro', cartaChiara: 'pergamena', cartaScura: 'notte', accento: 'ottone' },
      campione: [['#3A2414 url(texture/plank.jpg) center/320px 100%', '#1F1914', '#E3D8C3', '#D9B77A']] },
    { id: 'carta', nome: 'Paper and ink', v: { sfondo: 'tinta', modo: 'chiaro', cartaChiara: 'bianca', cartaScura: 'grafite', accento: 'rosso' },
      campione: [['#F3EFE6', '#FBFAF7', '#1F1B16', '#7A211B']] },
    { id: 'scuro', nome: 'Dark', v: { sfondo: 'tinta', modo: 'scuro', cartaChiara: 'crema', cartaScura: 'grafite', accento: 'universo' },
      campione: [['#131314', '#1D1E21', '#DDD9D1', '#E09383']] },
    { id: 'seppia', nome: 'Sepia and leather', v: { sfondo: 'cuoio', modo: 'chiaro', cartaChiara: 'seppia', cartaScura: 'notte', accento: 'ottone' },
      campione: [['#2A1B12', '#E6D3AE', '#33261A', '#76561B']] },
    { id: 'studio', nome: 'Green study', v: { sfondo: 'panno', modo: 'chiaro', cartaChiara: 'crema', cartaScura: 'notte', accento: 'verde' },
      campione: [['#123524', '#F4ECD9', '#2B2118', '#1F5138']] },
    { id: 'mezzanotte', nome: 'Midnight', v: { sfondo: 'blu', modo: 'scuro', cartaChiara: 'crema', cartaScura: 'blu', accento: 'ottone' },
      campione: [['#0C1322', '#101827', '#DAE1EE', '#D9B77A']] },
    { id: 'ardesia', nome: 'Slate', v: { sfondo: 'ardesia', modo: 'chiaro', cartaChiara: 'bianca', cartaScura: 'grafite', accento: 'ardesia' },
      campione: [['#252C34', '#FBFAF7', '#1F1B16', '#2F3A45']] },
    { id: 'nero', nome: 'Pitch black', v: { sfondo: 'nero', modo: 'scuro', cartaChiara: 'bianca', cartaScura: 'nera', accento: 'ardesia' },
      campione: [['#000000', '#0B0B0B', '#CFCAC0', '#B4C0CC']] },
    { id: 'universi', nome: 'One per universe', v: { sfondo: 'universo', modo: 'chiaro', cartaChiara: 'universo', cartaScura: 'universo', accento: 'universo' },
      campione: [['#11171D', '#F4F1EA', '#1B1F24', '#8E1B1B'], ['#0A1F18', '#E9E9E5', '#1A1E1D', '#1F5138'], ['#0E2747', '#EEE8D2', '#121C2B', '#1E4E8C']] }
  ];
  var PARTENZA = { sfondo: 'legno', modo: 'chiaro', cartaChiara: 'pergamena', cartaScura: 'notte', accento: 'universo',
                   carattere: 'garamond', interlinea: 'normale', allinea: 'sinistra', universo: '', sigla: '' };

  function voce(chiave, id) {
    var t = null;
    VOCI[chiave].forEach(function (v) { if (v.id === id) t = v; });
    return t;
  }
  function leggi() {
    var s = {}, salvato = null, k;
    try { salvato = JSON.parse(memoria.leggi(CHIAVE)); } catch (e) { salvato = null; }
    for (k in PARTENZA) {
      s[k] = PARTENZA[k];
      if (salvato && typeof salvato[k] === 'string' && (!VOCI[k] || voce(k, salvato[k]))) s[k] = salvato[k];
    }
    return s;
  }
  var stato = leggi();
  var sistema = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function scuro() { return stato.modo === 'scuro' || (stato.modo === 'auto' && !!sistema && sistema.matches); }

  // ------------------------------------------------------------ dalle scelte alla pagina
  function tinta() {                    // la barra del telefono prende il colore della barra dell'app
    var meta = document.querySelector('meta[name="theme-color"]');
    var c = window.getComputedStyle(radice).getPropertyValue('--barra-colore').trim();
    if (meta && /^#[0-9a-f]{3,8}$/i.test(c)) meta.setAttribute('content', c);
  }
  function applica() {
    var notte = scuro(), car = voce('carattere', stato.carattere), righe = voce('interlinea', stato.interlinea);
    radice.dataset.sfondo = stato.sfondo;
    radice.dataset.modo = notte ? 'scuro' : 'chiaro';
    radice.dataset.carta = notte ? stato.cartaScura : stato.cartaChiara;
    radice.dataset.accento = stato.accento;
    radice.dataset.allinea = stato.allinea;
    if (!radice.dataset.u && stato.sigla) radice.dataset.u = stato.sigla;
    radice.classList.toggle('piatto', stato.sfondo !== 'legno');
    radice.style.setProperty('--serif', car.pila);
    radice.style.setProperty('--scala', car.scala);
    radice.style.setProperty('--interlinea', righe.v);
    tinta();
  }
  function salva() {
    var car = voce('carattere', stato.carattere), s = {}, k;
    for (k in stato) s[k] = stato[k];
    s.pila = car.pila; s.scala = car.scala; s.righe = voce('interlinea', stato.interlinea).v;   // per lo script in cima alla pagina
    memoria.scrivi(CHIAVE, JSON.stringify(s));
  }

  // Chi ha qualcosa da tenere fermo mentre l'aspetto cambia (il punto del libro) si fa avvisare prima e dopo.
  var prima = [], dopo = [];
  function cambia(nuove) {
    var k, mosso = false;
    for (k in nuove) if (Object.prototype.hasOwnProperty.call(PARTENZA, k) && stato[k] !== nuove[k] && (!VOCI[k] || voce(k, nuove[k]))) mosso = true;
    if (!mosso) return;
    prima.forEach(function (f) { f(); });
    for (k in nuove) if (Object.prototype.hasOwnProperty.call(PARTENZA, k) && (!VOCI[k] || voce(k, nuove[k]))) stato[k] = nuove[k];
    applica(); salva();
    dopo.forEach(function (f) { f(); });
  }
  if (sistema) {
    var seguiSistema = function () {
      if (stato.modo !== 'auto') return;
      prima.forEach(function (f) { f(); }); applica(); dopo.forEach(function (f) { f(); });
    };
    if (sistema.addEventListener) sistema.addEventListener('change', seguiSistema); else if (sistema.addListener) sistema.addListener(seguiSistema);
  }

  function temaAttivo() {
    var id = '';
    TEMI.forEach(function (t) {
      var uguale = true, k;
      for (k in t.v) if (stato[k] !== t.v[k]) uguale = false;
      if (uguale) id = t.id;
    });
    return id;
  }

  // ------------------------------------------------------------ grandezza del testo (la stessa del libro: lettura.js)
  var CORPO_MIN = 14, CORPO_MAX = 46;
  function corpo() {
    var salvato = parseFloat(memoria.leggi(CHIAVE_CORPO));
    return salvato >= CORPO_MIN && salvato <= CORPO_MAX ? salvato : (window.innerWidth >= 900 ? 21 : 19);
  }
  function mettiCorpo(px, ricorda) {
    px = Math.max(CORPO_MIN, Math.min(CORPO_MAX, px));
    radice.style.setProperty('--corpo', px + 'px');
    if (ricorda) memoria.scrivi(CHIAVE_CORPO, String(px));
    return px;
  }

  // ------------------------------------------------------------ i comandi: un gruppo di bottoni per ogni pezzo
  // chiave: modo, sfondo, carta (quella del modo in uso), accento, carattere, interlinea, allinea.
  // Restituisce la funzione che lo ridisegna; ogni gruppo si ridisegna da sé quando l'aspetto cambia.
  var gruppi = [];
  function gruppo(chiave, dove) {
    var fatto = false;
    function disegna() {
      if (fatto && !dove.isConnected) return false;      // la pagina che lo conteneva non c'è più
      fatto = true;
      var k = chiave === 'carta' ? (scuro() ? 'cartaScura' : 'cartaChiara') : chiave;
      var colori = chiave === 'carta' || chiave === 'accento' || chiave === 'sfondo';
      var fuoco = document.activeElement && dove.contains(document.activeElement) ? document.activeElement.dataset.v : null;
      dove.textContent = '';
      VOCI[k].forEach(function (v) {
        var b = document.createElement('button'), nome = document.createElement('span');
        b.type = 'button'; b.dataset.v = v.id;
        b.className = colori ? 'campione' : 'scelta';
        b.setAttribute('aria-pressed', String(stato[k] === v.id));
        if (colori) {
          var tondo = document.createElement('span');
          tondo.className = 'tondo'; tondo.style.background = v.c;
          b.appendChild(tondo);
        }
        nome.className = 'nome'; nome.textContent = v.nome;
        if (chiave === 'carattere') nome.style.fontFamily = v.pila;
        b.appendChild(nome);
        b.addEventListener('click', function () { var p = {}; p[k] = v.id; cambia(p); });
        dove.appendChild(b);
        if (fuoco === v.id) { try { b.focus({ preventScroll: true }); } catch (e) { /* niente */ } }
      });
      return true;
    }
    disegna();
    gruppi.push(disegna);
    return disegna;
  }
  dopo.push(function () { gruppi = gruppi.filter(function (g) { return g(); }); });

  applica();
  mettiCorpo(corpo(), false);

  window.Aspetto = {
    VOCI: VOCI, TEMI: TEMI,
    stato: function () { var s = {}, k; for (k in stato) s[k] = stato[k]; return s; },
    scuro: scuro,
    cambia: cambia,
    temaAttivo: temaAttivo,
    scegliTema: function (id) { TEMI.forEach(function (t) { if (t.id === id) cambia(t.v); }); },
    daCapo: function () {              // l'aspetto di partenza; l'universo predefinito resta quello scelto
      var p = {}, k;
      for (k in PARTENZA) if (k !== 'universo' && k !== 'sigla') p[k] = PARTENZA[k];
      cambia(p);
    },
    gruppo: gruppo,
    ascolta: function (f1, f2) { if (f1) prima.push(f1); if (f2) dopo.push(f2); },
    corpo: corpo, mettiCorpo: mettiCorpo, CORPO_MIN: CORPO_MIN, CORPO_MAX: CORPO_MAX,
    // l'universo con cui si apre la biblioteca ('' = il primo) e quello che si sta guardando
    universo: function () { return stato.universo; },
    scegliUniverso: function (id, sigla) { cambia({ universo: id, sigla: sigla }); },
    ricordaSigla: function (sigla) { if (stato.sigla !== sigla) { stato.sigla = sigla; salva(); } },
    vedi: function (sigla) { if (sigla && radice.dataset.u !== sigla) { radice.dataset.u = sigla; tinta(); } }
  };
})();
