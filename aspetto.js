/* Biblioteca MDA, l'aspetto: tema, sfondo, carta, accento, caratteri, righe.

   Ogni scelta è un pezzo a sé e resta nella memoria del dispositivo (biblioteca.aspetto). I temi pronti
   sono combinazioni di pezzi: sceglierne uno li imposta tutti insieme, poi ognuno si può cambiare.
   Qui le scelte si leggono, si scrivono su <html> (attributi e variabili: i colori stanno in temi.css)
   e si offrono a chi disegna i comandi: la pagina delle impostazioni e il pannello «Aa» del libro.

   L'aspetto può essere uno per tutta la biblioteca o uno per universo («separa»). Le scelte comuni stanno in
   «comune», quelle di ogni universo in «per» (chiave: la sigla); «stato» è quello che vale adesso, per
   l'universo che si sta guardando. Un universo senza scelte sue prende quelle comuni.
   I caratteri vengono da caratteri.js (scritto da strumenti/caratteri.py).

   Lo stesso lavoro di applica() lo fa, in piccolo, lo script in cima a index.html, perché l'aspetto
   sia quello giusto dal primo disegno: se cambia uno, cambia l'altro. */
(function () {
  'use strict';

  var radice = document.documentElement;
  var memoria = window.Memoria;
  var CHIAVE = 'biblioteca.aspetto', CHIAVE_CORPO = 'biblioteca.corpo';

  // scala: l'altezza della x cambia da un carattere all'altro; così alla stessa grandezza si leggono uguali
  var CARATTERI = window.Caratteri.testo;
  // i titoli dei capitoli: come il testo, quello dell'universo (temi.css), uno dei caratteri da titolo o uno qualunque dei libri
  var TITOLI = [
    { id: 'testo', nome: 'Same as the text', gruppo: '', pila: 'inherit', scala: 0 },
    { id: 'universo', nome: 'By universe', gruppo: '', pila: 'var(--titoli-universo)', scala: 0 }
  ].concat(window.Caratteri.titoli, CARATTERI);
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
    titoli: TITOLI,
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
                   carattere: 'garamond', titoli: 'testo', interlinea: 'normale', allinea: 'sinistra' };

  function voce(chiave, id) {
    var t = null;
    VOCI[chiave].forEach(function (v) { if (v.id === id) t = v; });
    return t;
  }
  function valide(da) {                 // le scelte salvate che esistono ancora; le altre tornano quelle di partenza
    var s = {}, k;
    for (k in PARTENZA) s[k] = da && typeof da[k] === 'string' && voce(k, da[k]) ? da[k] : PARTENZA[k];
    if (da && da.corpo >= CORPO_MIN && da.corpo <= CORPO_MAX) s.corpo = +da.corpo;      // la grandezza, solo negli aspetti di un universo
    return s;
  }
  var CORPO_MIN = 14, CORPO_MAX = 46;
  var salvato = null;
  try { salvato = JSON.parse(memoria.leggi(CHIAVE)); } catch (e) { salvato = null; }
  salvato = salvato && typeof salvato === 'object' ? salvato : {};
  var comune = valide(salvato), per = {}, separa = salvato.separa === true;
  if (salvato.per && typeof salvato.per === 'object') Object.keys(salvato.per).forEach(function (u) { if (/^[a-z]{1,3}$/.test(u)) per[u] = valide(salvato.per[u]); });
  var predefinito = typeof salvato.universo === 'string' ? salvato.universo : '';     // l'universo con cui si apre la biblioteca
  var sigla = typeof salvato.sigla === 'string' ? salvato.sigla : '';                  // e la sua sigla
  function qui() { return radice.dataset.u || sigla; }                                 // l'universo che si sta guardando
  function suo() { return separa && per[qui()] ? per[qui()] : null; }
  var stato = {};
  function componi() { var da = suo() || comune, k; for (k in PARTENZA) stato[k] = da[k]; }
  componi();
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
    radice.dataset.titoli = stato.titoli;
    if (!radice.dataset.u && sigla) radice.dataset.u = sigla;
    radice.classList.toggle('piatto', stato.sfondo !== 'legno');
    radice.style.setProperty('--serif', car.pila);
    radice.style.setProperty('--scala', car.scala);
    radice.style.setProperty('--interlinea', righe.v);
    var tit = titoliDi(stato);
    radice.style.setProperty('--titoli', tit.pila);
    radice.style.setProperty('--scala-titoli', tit.scala);
    tinta();
  }
  // il carattere dei titoli e la sua misura: quanto va corretto rispetto al testo che ha intorno
  function titoliDi(s) {
    var t = voce('titoli', s.titoli), car = voce('carattere', s.carattere);
    return { pila: t.id === 'testo' ? 'var(--serif)' : t.pila, scala: t.scala ? Math.round(t.scala / car.scala * 100) / 100 : 1 };
  }
  function daScrivere(s) {             // con in più quello che serve allo script in cima alla pagina, che l'elenco dei caratteri non ce l'ha
    var o = {}, k, car = voce('carattere', s.carattere), tit = titoliDi(s);
    for (k in s) o[k] = s[k];
    o.pila = car.pila; o.scala = car.scala; o.righe = voce('interlinea', s.interlinea).v; o.pilaTitoli = tit.pila; o.scalaTitoli = tit.scala;
    return o;
  }
  function salva() {
    var s = daScrivere(comune);
    s.universo = predefinito; s.sigla = sigla; s.separa = separa; s.per = {};
    Object.keys(per).forEach(function (u) { s.per[u] = daScrivere(per[u]); });
    memoria.scrivi(CHIAVE, JSON.stringify(s));
  }

  // Chi ha qualcosa da tenere fermo mentre l'aspetto cambia (il punto del libro) si fa avvisare prima e dopo.
  var prima = [], dopo = [];
  function attorno(f) {                 // f cambia l'aspetto: chi sta intorno lo sa prima e dopo
    prima.forEach(function (g) { g(); });
    f(); componi(); applica(); mettiCorpo(corpo(), false);
    dopo.forEach(function (g) { g(); });
  }
  function copia(s) { var o = {}, k; for (k in s) o[k] = s[k]; return o; }
  function dove() {                     // dove si scrive una scelta: nell'aspetto dell'universo che si guarda o in quello comune
    if (!separa || !qui()) return comune;
    if (!per[qui()]) per[qui()] = copia(comune);
    return per[qui()];
  }
  function cambia(nuove) {
    var buone = {}, k, mosso = false;
    for (k in nuove) if (Object.prototype.hasOwnProperty.call(PARTENZA, k) && voce(k, nuove[k])) { buone[k] = nuove[k]; if (stato[k] !== nuove[k]) mosso = true; }
    if (!mosso) return;
    attorno(function () { var d = dove(), j; for (j in buone) d[j] = buone[j]; });
    salva();
  }
  // Un aspetto solo o uno per universo. Il passaggio non cambia niente di quello che si sta guardando: quando si separa,
  // questo universo parte dall'aspetto comune; quando si riunisce, il suo diventa quello di tutti. Gli aspetti degli altri
  // universi restano da parte: a separare di nuovo si ritrovano.
  function mettiSepara(si) {
    si = !!si;
    if (si === separa) return;
    var px = corpo(), u = qui();
    attorno(function () {
      if (si) {
        separa = true;
        if (u) { per[u] = copia(comune); per[u].corpo = px; }
      } else {
        var mio = suo();
        if (mio) { comune = copia(mio); delete comune.corpo; }
        separa = false;
        memoria.scrivi(CHIAVE_CORPO, String(px));
      }
    });
    salva();
  }
  if (sistema) {
    var seguiSistema = function () {
      if (stato.modo !== 'auto') return;
      attorno(function () { /* cambia solo chiaro o scuro */ });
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
  function corpo() {
    var mio = suo(), px = mio && mio.corpo ? mio.corpo : parseFloat(memoria.leggi(CHIAVE_CORPO));
    return px >= CORPO_MIN && px <= CORPO_MAX ? px : (window.innerWidth >= 900 ? 21 : 19);
  }
  function mettiCorpo(px, ricorda) {
    px = Math.max(CORPO_MIN, Math.min(CORPO_MAX, px));
    radice.style.setProperty('--corpo', px + 'px');
    if (ricorda) {
      if (separa && qui()) { dove().corpo = px; salva(); }
      else memoria.scrivi(CHIAVE_CORPO, String(px));
    }
    return px;
  }

  // ------------------------------------------------------------ i comandi: un gruppo di bottoni per ogni pezzo
  // chiave: modo, sfondo, carta (quella del modo in uso), accento, interlinea, allinea. I caratteri hanno un elenco loro (elenco).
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
  // I caratteri sono tanti: si vede quello in uso, scritto con sé stesso; toccandolo si apre l'elenco, diviso in gruppi, ognuno col
  // suo carattere. L'elenco resta aperto dopo la scelta, così si provano uno dopo l'altro guardando la pagina.
  // Le voci si disegnano la prima volta che si apre: prima nessun carattere viene scaricato.
  var elencoAperto = null;             // uno alla volta: aprirne uno chiude l'altro
  function elenco(chiave, dove, titolo) {
    var fatto = false, aperto = false, piena = false, voci = [];
    var b = document.createElement('button'), lista = document.createElement('div');
    var k = document.createElement('span'), nome = document.createElement('span'), punta = document.createElement('i');
    b.type = 'button'; b.className = 'apri-elenco'; b.setAttribute('aria-expanded', 'false');
    k.className = 'k'; k.textContent = titolo; nome.className = 'nome'; punta.setAttribute('aria-hidden', 'true');
    b.appendChild(k); b.appendChild(nome); b.appendChild(punta);
    lista.className = 'elenco'; lista.hidden = true; lista.setAttribute('role', 'group'); lista.setAttribute('aria-label', titolo);
    dove.textContent = ''; dove.appendChild(b); dove.appendChild(lista);
    function riempi() {
      piena = true;
      var ultimo = '';
      VOCI[chiave].forEach(function (v) {
        if (v.gruppo && v.gruppo !== ultimo) { var h = document.createElement('div'); h.className = 'gruppo'; h.textContent = v.gruppo; lista.appendChild(h); ultimo = v.gruppo; }
        var c = document.createElement('button');
        c.type = 'button'; c.dataset.v = v.id; c.className = 'carattere';
        c.textContent = v.nome;
        veste(c, v);
        c.addEventListener('click', function () { var p = {}; p[chiave] = v.id; cambia(p); });
        lista.appendChild(c); voci.push(c);
      });
    }
    function veste(e, v) {             // ogni nome col suo carattere, tutti alti uguale
      e.style.fontFamily = v.id === 'testo' ? 'var(--serif)' : v.pila;
      e.style.fontSize = Math.round(20 * (v.scala || (v.id === 'testo' ? voce('carattere', stato.carattere).scala : 0.9)) * 10) / 10 + 'px';
    }
    function disegna() {
      if (fatto && !dove.isConnected) return false;
      fatto = true;
      var v = voce(chiave, stato[chiave]);
      nome.textContent = v.nome; veste(nome, v);
      voci.forEach(function (c) {
        c.setAttribute('aria-pressed', String(c.dataset.v === stato[chiave]));
        if (c.dataset.v === 'testo') veste(c, voce(chiave, 'testo'));
      });
      return true;
    }
    function metti(si) { aperto = si; lista.hidden = !si; b.setAttribute('aria-expanded', String(si)); }
    function chiudi() { metti(false); }
    b.addEventListener('click', function () {
      if (!aperto && elencoAperto && elencoAperto !== chiudi) elencoAperto();
      metti(!aperto);
      elencoAperto = aperto ? chiudi : null;
      if (aperto && !piena) riempi();
      disegna();
      if (aperto) {
        var c = lista.querySelector('[aria-pressed="true"]');
        if (c) lista.scrollTop = c.offsetTop - lista.offsetTop - (lista.clientHeight - c.offsetHeight) / 2;
      }
    });
    disegna();
    gruppi.push(disegna);
    return disegna;
  }

  // Per chi vale quello che si sceglie: tutti gli universi o solo quello che si guarda. nome(): come si chiama l'universo di adesso.
  function ambito(dove, nome) {
    var fatto = false;
    function disegna() {
      if (fatto && !dove.isConnected) return false;
      fatto = true;
      dove.textContent = '';
      [{ si: false, t: 'All universes' }, { si: true, t: 'Only ' + (nome() || 'this universe') }].forEach(function (x) {
        var b = document.createElement('button'), n = document.createElement('span');
        b.type = 'button'; b.className = 'scelta'; b.dataset.v = x.si ? 'uno' : 'tutti';
        b.setAttribute('aria-pressed', String(separa === x.si));
        n.className = 'nome'; n.textContent = x.t; b.appendChild(n);
        b.addEventListener('click', function () { mettiSepara(x.si); });
        dove.appendChild(b);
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
    daCapo: function () { cambia(PARTENZA); },       // l'aspetto di partenza; l'universo predefinito resta quello scelto
    separa: function () { return separa; }, mettiSepara: mettiSepara,
    elenco: elenco, ambito: ambito,
    gruppo: gruppo,
    ascolta: function (f1, f2) { if (f1) prima.push(f1); if (f2) dopo.push(f2); },
    corpo: corpo, mettiCorpo: mettiCorpo, CORPO_MIN: CORPO_MIN, CORPO_MAX: CORPO_MAX,
    // l'universo con cui si apre la biblioteca ('' = il primo) e quello che si sta guardando
    universo: function () { return predefinito; },
    scegliUniverso: function (id, sua) { predefinito = id; sigla = sua; salva(); dopo.forEach(function (f) { f(); }); },
    ricordaSigla: function (sua) { if (sigla !== sua) { sigla = sua; salva(); } },
    qui: qui,
    vedi: function (sua) {              // si passa a guardare un altro universo: se ognuno ha il suo aspetto, cambia tutto
      if (!sua || radice.dataset.u === sua) return;
      if (!separa) { radice.dataset.u = sua; tinta(); return; }
      attorno(function () { radice.dataset.u = sua; });
    }
  };
})();
