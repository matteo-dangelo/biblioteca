/* Biblioteca MDA, la copertina a tutta pagina.
   Le copertine hanno la forma di un libro; lo schermo di un telefono è più alto, la pagina sul PC più larga. Ritagliare
   taglierebbe titoli e cornici, stirare deformerebbe lettere e disegni. Qui si allunga solo il materiale vuoto, fra la
   cornice, il titolo e il disegno: cuoio, lamiera. Tutto quello che è disegnato resta com'è, della sua misura.

   Come, per allungare in altezza (per allargare si fa lo stesso sull'immagine girata):
   1. si cercano i disegni: quadretti dove il contrasto è molto più forte di quello che la stessa colonna ha di solito (i
      filetti verticali della cornice ci sono a ogni altezza, quindi non contano). Le macchie piccole e isolate (graffi, ruggine)
      non sono disegni: restano dove sono, una volta sola;
   2. fra un disegno e l'altro restano le fasce vuote; lo spazio in più si divide fra loro, in proporzione, così il titolo resta
      alla stessa altezza relativa;
   3. in ogni fascia si separano l'andamento (luci, ombre, filetti), che si distende, e la grana, che non si stira: le righe di
      prima restano, e in mezzo se ne aggiungono altre specchiando quelle vicine.

   Copertina.stendi(immagine, largo, alto) restituisce una tela con quelle proporzioni, o null se non può. */
(function () {
  'use strict';
  var LATO = 16;                       // lato dei quadretti, in pixel della copertina (larga 880)
  var SOGLIA = 2.2, STACCO = 24, MACCHIA = 7;       // quanto un quadretto deve spiccare per essere un disegno
  var VUOTO = 48;                      // una fascia più bassa fa parte del disegno: fra il titolo e il suo filetto, per esempio
  var PASSO = 14;                      // l'andamento: una media ogni tante righe, e in mezzo si sfuma
  var SFUMA = 20;                      // righe in cui le due metà della grana aggiunta passano una nell'altra

  // ------------------------------------------------------------ 1. i disegni
  // media su un quadrato, un canale solo
  function media(da, w, h, r) {
    var t = new Float32Array(da.length), o = new Float32Array(da.length), x, y, s, i, d = 2 * r + 1;
    for (y = 0; y < h; y++) {
      i = y * w; s = 0;
      for (x = -r; x <= r; x++) s += da[i + Math.min(w - 1, Math.max(0, x))];
      for (x = 0; x < w; x++) { t[i + x] = s / d; s += da[i + Math.min(w - 1, x + r + 1)] - da[i + Math.max(0, x - r)]; }
    }
    var c = new Float32Array(w);
    for (y = -r; y <= r; y++) { i = Math.min(h - 1, Math.max(0, y)) * w; for (x = 0; x < w; x++) c[x] += t[i + x]; }
    for (y = 0; y < h; y++) {
      var a = Math.min(h - 1, y + r + 1) * w, b = Math.max(0, y - r) * w; i = y * w;
      for (x = 0; x < w; x++) { o[i + x] = c[x] / d; c[x] += t[a + x] - t[b + x]; }
    }
    return o;
  }
  // Si cerca sull'immagine a metà: basta, e costa un quarto. I risultati tornano nelle misure intere.
  function cerca(pix, W, H) {
    var w = W >> 1, h = H >> 1, verde = new Float32Array(w * h), i, x, y, q, r, c, Q = LATO / 2;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = (2 * y * W + 2 * x) * 4 + 1; verde[y * w + x] = (pix[i] + pix[i + 4] + pix[i + W * 4] + pix[i + W * 4 + 4]) / 4; }
    var m = media(verde, w, h, 5), nq = Math.ceil(w / Q), nr = Math.ceil(h / Q), e = new Float32Array(nq * nr), n = new Float32Array(nq * nr);
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) { i = y * w + x; q = (y / Q | 0) * nq + (x / Q | 0); var g = verde[i] - m[i]; e[q] += g * g; n[q]++; }
    for (q = 0; q < e.length; q++) e[q] /= n[q];
    // il contrasto di sempre: per ogni colonna di quadretti, e comunque non meno di quello del materiale
    var tutti = Array.prototype.slice.call(e).sort(function (a, b) { return a - b; }), base = tutti[tutti.length * 0.4 | 0];
    var pieno = new Uint8Array(nq * nr);
    for (c = 0; c < nq; c++) {
      var col = [];
      for (r = 0; r < nr; r++) col.push(e[r * nq + c]);
      col.sort(function (a, b) { return a - b; });
      var solito = Math.max(base, col[nr * 0.3 | 0]);
      for (r = 0; r < nr; r++) if (e[r * nq + c] > solito * SOGLIA + 25) pieno[r * nq + c] = 1;
    }
    // le campiture piatte (il tronco di un albero) hanno poco contrasto dentro: si riconoscono perché il loro tono stacca da quello
    // che la riga ha lì intorno. Si guarda solo in mezzo, dentro la cornice.
    var tono = new Float32Array(nq * nr), mediana = function (v) { v.sort(function (a, b) { return a - b; }); return v[v.length >> 1]; };
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) tono[(y / Q | 0) * nq + (x / Q | 0)] += verde[y * w + x];
    for (q = 0; q < tono.length; q++) tono[q] /= n[q];
    for (r = Math.ceil(nr * 0.12); r < nr * 0.88; r++) for (c = Math.ceil(nq * 0.14); c < nq * 0.86; c++) {
      var t2 = []; for (i = Math.max(0, c - 16); i <= Math.min(nq - 1, c + 16); i++) t2.push(tono[r * nq + i]);
      if (Math.abs(tono[r * nq + c] - mediana(t2)) > STACCO) pieno[r * nq + c] = 1;
    }
    // i filetti impressi nel cuoio si vedono poco in un quadretto, ma corrono per tutta la riga: nella media della riga spiccano
    var prof = new Float32Array(h), righe = new Uint8Array(h), scarti = [];
    for (y = 0; y < h; y++) { var s0 = 0; for (x = w * 0.2 | 0; x < w * 0.8; x++) s0 += verde[y * w + x]; prof[y] = s0 / (w * 0.6); }
    var liscio = media(prof, 1, h, 4);
    for (y = 0; y < h; y++) scarti.push(Math.abs(prof[y] - liscio[y]));
    var norma = mediana(scarti.slice());
    for (y = 0; y < h; y++) if (scarti[y] > norma * 5 + 0.8) for (i = Math.max(0, y - 4); i <= Math.min(h - 1, y + 4); i++) righe[i] = 1;
    // gruppi di quadretti vicini: i più piccoli sono macchie
    var visto = new Uint8Array(nq * nr), macchia = new Uint8Array(nq * nr);
    for (q = 0; q < pieno.length; q++) {
      if (!pieno[q] || visto[q]) continue;
      var coda = [q], gruppo = []; visto[q] = 1;
      while (coda.length) {
        var k = coda.pop(), kr = k / nq | 0, kc = k % nq; gruppo.push(k);
        for (r = Math.max(0, kr - 1); r <= Math.min(nr - 1, kr + 1); r++) for (c = Math.max(0, kc - 3); c <= Math.min(nq - 1, kc + 3); c++) {
          i = r * nq + c; if (pieno[i] && !visto[i]) { visto[i] = 1; coda.push(i); }
        }
      }
      if (gruppo.length <= MACCHIA) gruppo.forEach(function (k) { macchia[k] = 1; pieno[k] = 0; });
    }
    return { nq: nq, nr: nr, pieno: pieno, macchia: macchia, righe: righe };
  }

  // ------------------------------------------------------------ 2. le fasce vuote
  function fasce(d, w, h, pari) {
    var Q = LATO, v = [], da = -1, lati = Math.max(1, Math.round(d.nq * 0.055));         // il taglio del libro, ai lati, non conta: lì è sempre mosso
    for (var r = 0; r <= d.nr; r++) {
      var vuota = r < d.nr && r * Q >= h * 0.045 && (r + 1) * Q <= h * 0.955;
      for (var c = lati; vuota && c < d.nq - lati; c++) if (d.pieno[r * d.nq + c]) vuota = false;
      // dentro la riga di quadretti, riga per riga, i filetti
      for (var y = r * Q; y < Math.min(h, (r + 1) * Q) + (r === d.nr ? 1 : 0); y++) {
        if (vuota && !d.righe[Math.min(d.righe.length - 1, y >> 1)]) { if (da < 0) da = y; }
        else if (da >= 0) { if (y - da >= (pari ? VUOTO / 2 : VUOTO)) v.push([da + 3, y - 3]); da = -1; }
      }
    }
    if (!pari) return v;
    // per allargare servono solo i due spazi accanto alla cornice: in mezzo ci sono le parole di un titolo, che non vanno staccate
    var sx = v.filter(function (b) { return b[0] < h * 0.2; })[0], dx = v.filter(function (b) { return b[1] > h * 0.78; }).pop();
    return sx && dx && sx !== dx ? [sx, dx] : [];
  }

  // ------------------------------------------------------------ 3. allungare
  // Le medie della fascia, una ogni PASSO righe, senza le macchie: { n: quante, v: valori, riga(y): dove cade la riga y }
  function andamento(pix, fila, a, b, escluse) {
    var L = b - a, n = Math.max(2, Math.round(L / PASSO)), v = new Float32Array(n * fila), x, k, y, i, j, conta;
    for (k = 0; k < n; k++) {
      var y0 = Math.floor(k * L / n), y1 = Math.floor((k + 1) * L / n); j = k * fila;
      if (!escluse) {
        for (y = y0; y < y1; y++) { i = (a + y) * fila; for (x = 0; x < fila; x++) v[j + x] += pix[i + x]; }
        for (x = 0; x < fila; x++) v[j + x] /= y1 - y0;
      } else for (x = 0; x < fila; x++) {
        conta = 0;
        for (y = y0; y < y1; y++) if (!escluse[y * (fila >> 2) + (x >> 2)]) { v[j + x] += pix[(a + y) * fila + x]; conta++; }
        v[j + x] = conta ? v[j + x] / conta : NaN;
      }
    }
    if (escluse) for (x = 0; x < fila; x++) {             // dove c'era solo una macchia vale la media buona più vicina
      for (k = 1; k < n; k++) if (v[k * fila + x] !== v[k * fila + x]) v[k * fila + x] = v[(k - 1) * fila + x];
      for (k = n - 2; k >= 0; k--) if (v[k * fila + x] !== v[k * fila + x]) v[k * fila + x] = v[(k + 1) * fila + x];
      if (v[x] !== v[x]) for (k = 0; k < n; k++) v[k * fila + x] = pix[(a + Math.floor((k + 0.5) * L / n)) * fila + x];
    }
    // scrive in «su» (da «o») l'andamento della riga y della fascia, anche fra una riga e l'altra
    return function (y, su, o) {
      var p = Math.max(0, Math.min(n - 1, (y + 0.5) * n / L - 0.5)), p0 = Math.min(n - 2, p | 0), f = p - p0, i0 = p0 * fila, i1 = i0 + fila, g = 1 - f;
      for (var x = 0; x < fila; x++) su[o + x] = v[i0 + x] * g + v[i1 + x] * f;
    };
  }
  function palla(i, L) { i %= 2 * L; return i < L ? i : 2 * L - 1 - i; }      // avanti e indietro fra 0 e L-1

  // pix: i pixel (rosso, verde, blu, trasparenza) di un'immagine w per h; su: quelli della stessa immagine alta «alto», da riempire.
  // pari: lo spazio in più va metà prima e metà dopo (per allargare: titolo e disegno restano al centro). Restituisce vero se è riuscito.
  function allunga(pix, w, h, su, alto, pari) {
    var d = cerca(pix, w, h), v = fasce(d, w, h, pari), tot = 0, extra = alto - h, fila = w * 4, q = 0, fatto = 0, dato = 0;
    v.forEach(function (b) { tot += b[1] - b[0]; });
    if (!v.length || (!pari && tot < h * 0.08)) return false;
    function copia(a, b) { su.set(pix.subarray(a * fila, b * fila), q * fila); q += b - a; }
    // andamento, grana e macchie di ogni fascia
    var dati = v.map(function (b) {
      var L = b[1] - b[0], escluse = null, x, y, i, j;
      for (y = 0; y < L; y++) for (x = 0; x < w; x++) if (d.macchia[((y + b[0]) / LATO | 0) * d.nq + (x / LATO | 0)]) {
        if (!escluse) escluse = new Uint8Array(L * w);
        escluse[y * w + x] = 1;
      }
      var liscia = andamento(pix, fila, b[0], b[1], escluse), grana = new Float32Array(L * fila);
      for (y = 0; y < L; y++) { j = y * fila; liscia(y, grana, j); i = (b[0] + y) * fila; for (x = 0; x < fila; x++) grana[j + x] = pix[i + x] - grana[j + x]; }
      return { L: L, liscia: liscia, grana: grana, escluse: escluse };
    });
    var larga = dati.reduce(function (a, b) { return b.L > a.L ? b : a; });      // la fascia più alta: presta la grana alle altre
    var riga = new Float32Array(fila);
    function somma(da, quale, peso) {  // aggiunge alla riga una riga di grana, senza le macchie
      if (peso < 0.01) return;
      var j = quale * fila, e = quale * w, g = da.grana, x;
      if (!da.escluse) for (x = 0; x < fila; x++) riga[x] += peso * g[j + x];
      else for (x = 0; x < fila; x++) if (!da.escluse[e + (x >> 2)]) riga[x] += peso * g[j + x];
    }
    v.forEach(function (b, k) {
      copia(fatto, b[0]); fatto = b[1];
      var D = dati[k], L = D.L, piu = k === v.length - 1 ? extra - dato : Math.round(extra * (pari ? 0.5 : L / tot)), N = L + piu, A = L >> 1, B = L - A, y, x, j;
      dato += piu;
      for (y = 0; y < N; y++) {
        D.liscia(y / (N - 1) * (L - 1), riga, 0);
        if (y < A || y >= N - B) { j = (y < A ? y : y - piu) * fila; for (x = 0; x < fila; x++) riga[x] += D.grana[j + x]; }
        else {
          // righe aggiunte: le vicine specchiate, e più in là quelle della fascia più alta, per non ripetere sempre le stesse
          var z = y - A, s, g1 = A - 1 - palla(z, A), g2 = A + palla(piu - 1 - z, B);
          var a1 = Math.min(1, Math.max(0, (z - A * 0.4) / SFUMA)), a2 = Math.min(1, Math.max(0, (piu - 1 - z - B * 0.4) / SFUMA));
          if (D === larga) { s = Math.min(1, Math.max(0, (z - piu / 2) / SFUMA + 0.5)); somma(D, g1, Math.sqrt(1 - s)); somma(D, g2, Math.sqrt(s)); }
          else if (a1 < 1 && a2 < 1) { s = z / piu; somma(D, g1, Math.sqrt(1 - s)); somma(D, g2, Math.sqrt(s)); }
          else { somma(D, g1, Math.sqrt(1 - a1)); somma(D, g2, Math.sqrt(1 - a2)); somma(larga, palla(z + (k * 37) % larga.L, larga.L), Math.sqrt(Math.min(a1, a2))); }
        }
        j = q * fila;
        for (x = 0; x < fila; x++) su[j + x] = riga[x];
        q++;
      }
    });
    copia(fatto, h);
    return true;
  }

  function gira(da, w, h, su) {        // righe e colonne scambiate; un pixel alla volta
    var a = new Uint32Array(da.buffer), b = new Uint32Array(su.buffer), x, y;
    for (y = 0; y < h; y++) for (x = 0; x < w; x++) b[x * h + y] = a[y * w + x];
    return su;
  }

  function stendi(im, largo, alto) {
    try {
      var w = im.naturalWidth, h = im.naturalHeight, t = document.createElement('canvas'), c;
      if (!w || !h || !(largo > 0) || !(alto > 0)) return null;
      t.width = w; t.height = h; c = t.getContext('2d', { willReadFrequently: true }); c.drawImage(im, 0, 0);
      var W = w, H = Math.round(w * alto / largo);
      if (Math.abs(H - h) < 3) return t;
      if (H < h) { H = h; W = Math.round(h * largo / alto); }
      if (W * H > 9e6) return null;
      var pix = c.getImageData(0, 0, w, h).data, fuori = c.createImageData(W, H), bene;
      if (H > h) bene = allunga(pix, w, h, fuori.data, H, false);
      else {
        var steso = new Uint8ClampedArray(W * H * 4);
        bene = allunga(gira(pix, w, h, new Uint8ClampedArray(pix.length)), h, w, steso, W, true);
        if (bene) gira(steso, h, W, fuori.data);
      }
      if (!bene) return null;
      t.width = W; t.height = H;
      c.putImageData(fuori, 0, 0);
      return t;
    } catch (e) { return null; }
  }

  window.Copertina = { stendi: stendi };
})();
