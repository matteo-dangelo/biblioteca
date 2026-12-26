/* Biblioteca MDA, deposito: da dove arrivano catalogo, copertine e libri, e la memoria del dispositivo.

   Il resto dell'app chiede tutto qui e non sa da dove viene. Ci sono tre modi:
   - "inclusi": i dati stanno dentro la pagina (anteprime in un solo file);
   - "chiari":  i dati si scaricano così come sono dalla cartella dati/ (lavoro e prove in locale);
   - "cifrati": il sito pubblico. In dati/ ci sono solo file cifrati (strumenti/pubblica.py): indice.bin, che
                contiene il catalogo e i nomi degli altri file, un file con le copertine, uno per libro e uno
                per le pagine d'apertura di ogni libro (quelle che nel PDF vengono prima del testo).
                Ogni file è «MDA1» + 12 byte di vettore + il contenuto compresso (gzip) e cifrato con
                AES-256-GCM. La chiave si dà una volta e resta nella memoria del dispositivo; i file
                restano sul dispositivo, cifrati, e da lì si legge anche senza rete. */
(function () {
  'use strict';

  // ------------------------------------------------------------ memoria del dispositivo
  var riserva = {};
  window.Memoria = {
    leggi: function (k) {
      try { var v = window.localStorage.getItem(k); if (v !== null) return v; } catch (e) { /* memoria non disponibile */ }
      return Object.prototype.hasOwnProperty.call(riserva, k) ? riserva[k] : null;
    },
    scrivi: function (k, v) {
      riserva[k] = v;
      try { window.localStorage.setItem(k, v); } catch (e) { /* resta nella riserva, per questa seduta */ }
    },
    segno: function (id) {             // il segnalibro di un libro, o null
      try { var s = JSON.parse(this.leggi('biblioteca.segno.' + id)); return s && typeof s.c === 'number' ? s : null; } catch (e) { return null; }
    }
  };

  // ------------------------------------------------------------ dati
  var inclusi = null, el = document.getElementById('dati-inclusi');
  if (el) { try { inclusi = JSON.parse(el.textContent); } catch (e) { inclusi = null; } }
  var modo = document.querySelector('meta[name="biblioteca-dati"]');
  var cifrati = !inclusi && !!modo && modo.getAttribute('content') === 'cifrati';
  var catalogoLetto = null;

  function scarica(indirizzo) {
    // no-cache: si chiede sempre al sito se il file è cambiato, così una revisione arriva subito
    return fetch(indirizzo, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error(indirizzo + ': ' + r.status);
      return r.json();
    });
  }

  // ------------------------------------------------------------ dati cifrati
  var CHIAVE = 'biblioteca.chiave', SCORTA = 'biblioteca-dati', DATI = 'dati/';
  var indiceLetto = null, copertineLette = null, chiaveViva = null;

  // gli errori portano un codice: chiusa (manca la chiave), chiave (non apre), rete, vecchio (browser), manca, formato
  function guasto(codice) { var e = new Error(codice); e.codice = codice; return e; }
  function nulla() {}
  function daEsa(h) { var a = new Uint8Array(h.length / 2); for (var i = 0; i < a.length; i++) a[i] = parseInt(h.substr(2 * i, 2), 16); return a; }
  function importa(esa) {
    if (!window.crypto || !window.crypto.subtle || typeof DecompressionStream === 'undefined') return Promise.reject(guasto('vecchio'));
    return window.crypto.subtle.importKey('raw', daEsa(esa), { name: 'AES-GCM' }, false, ['decrypt']);
  }
  function scorta() {                 // dove restano i file sul dispositivo; null se il browser non la concede
    try { return window.caches ? window.caches.open(SCORTA).catch(function () { return null; }) : Promise.resolve(null); }
    catch (e) { return Promise.resolve(null); }
  }
  function sgonfia(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(); }
  function decifra(buf, chiave) {
    var u = new Uint8Array(buf);
    if (u.length < 33 || u[0] !== 77 || u[1] !== 68 || u[2] !== 65 || u[3] !== 49) return Promise.reject(guasto('formato'));
    return window.crypto.subtle.decrypt({ name: 'AES-GCM', iv: u.subarray(4, 16) }, chiave, u.subarray(16))
      .then(sgonfia, function () { throw guasto('chiave'); });
  }
  function testo(buf) { return new TextDecoder('utf-8').decode(buf); }

  // Un file di dati: prima dalla scorta del dispositivo, poi dalla rete, e allora finisce nella scorta.
  // I nomi dei file cambiano quando cambia il contenuto: quello che è nella scorta è sempre buono.
  function prendi(nome) {
    var url = DATI + nome + '.bin';
    return scorta().then(function (c) {
      return (c ? c.match(url) : Promise.resolve(null)).then(function (r) {
        if (r) return r.arrayBuffer();
        return fetch(url).then(function (r2) {
          if (!r2.ok) throw guasto('rete');
          return (c ? c.put(url, r2.clone()).catch(nulla) : Promise.resolve()).then(function () { return r2.arrayBuffer(); });
        }, function () { throw guasto('rete'); });
      });
    });
  }
  // L'indice: prima dalla rete, per sapere se qualcosa è cambiato; senza rete, l'ultimo scaricato.
  function prendiIndice() {
    var url = DATI + 'indice.bin';
    return scorta().then(function (c) {
      return fetch(url, { cache: 'no-cache' }).then(function (r) {
        if (!r.ok) throw new Error('rete');
        return (c ? c.put(url, r.clone()).catch(nulla) : Promise.resolve()).then(function () { return r.arrayBuffer(); });
      }).catch(function () {
        return (c ? c.match(url) : Promise.resolve(null)).then(function (r) { if (!r) throw guasto('rete'); return r.arrayBuffer(); });
      });
    });
  }
  function leggiIndice(esa) {         // con la chiave data, o con quella del dispositivo
    var k = esa || window.Memoria.leggi(CHIAVE);
    if (!k) return Promise.reject(guasto('chiusa'));
    return Promise.all([importa(k), prendiIndice()]).then(function (r) {
      return decifra(r[1], r[0]).then(function (b) { chiaveViva = r[0]; return JSON.parse(testo(b)); });
    });
  }

  window.Deposito = {
    cifrati: cifrati,
    catalogo: function () {
      if (!catalogoLetto) {
        if (inclusi) catalogoLetto = Promise.resolve(inclusi.catalogo);
        else if (cifrati) {
          var mio = indiceLetto = leggiIndice();
          catalogoLetto = mio.then(function (ix) { return ix.catalogo; });
          // se non va (manca la chiave, manca la rete) si deve poter riprovare
          catalogoLetto.catch(function () { if (indiceLetto === mio) { catalogoLetto = null; indiceLetto = null; } });
        } else catalogoLetto = scarica('dati/catalogo.json');
      }
      return catalogoLetto;
    },
    copertina: function (id) {         // l'indirizzo dell'immagine
      if (inclusi) return Promise.resolve(inclusi.copertine[id] ? 'data:image/jpeg;base64,' + inclusi.copertine[id] : '');
      if (cifrati) {
        if (!indiceLetto) return Promise.resolve('');
        if (!copertineLette) {
          copertineLette = indiceLetto.then(function (ix) { return prendi(ix.copertine); })
            .then(function (b) { return decifra(b, chiaveViva); }).then(function (b) { return JSON.parse(testo(b)); });
          copertineLette.catch(function () { copertineLette = null; });
        }
        return copertineLette.then(function (m) { return m[id] ? 'data:image/jpeg;base64,' + m[id] : ''; }, function () { return ''; });
      }
      return Promise.resolve('dati/copertine/' + id + '.jpg');
    },
    libro: function (id) {
      if (!/^[a-z0-9-]+$/.test(id || '')) return Promise.reject(new Error('id non valido'));
      if (inclusi) return inclusi.libri[id] ? Promise.resolve(inclusi.libri[id]) : Promise.reject(new Error('libro non incluso'));
      if (cifrati) {
        if (!indiceLetto) return Promise.reject(guasto('chiusa'));
        return indiceLetto.then(function (ix) {
          if (!ix.libri[id]) throw guasto('manca');
          return prendi(ix.libri[id]);
        }).then(function (b) { return decifra(b, chiaveViva); }).then(function (b) { return JSON.parse(testo(b)); });
      }
      return scarica('dati/libri/' + id + '/libro.json');
    },
    // Le pagine che nel PDF vengono prima del testo, copertina compresa: { larga, alta, pagine: [indirizzi delle immagini] }.
    // null se il libro non ne ha o se non si riescono a prendere: allora il libro comincia dal primo capitolo.
    apertura: function (id) {
      if (inclusi || !/^[a-z0-9-]+$/.test(id || '')) return Promise.resolve(null);
      var letta;
      if (cifrati) {
        if (!indiceLetto) return Promise.resolve(null);
        letta = indiceLetto.then(function (ix) {
          if (!ix.aperture || !ix.aperture[id]) return null;
          return prendi(ix.aperture[id]).then(function (b) { return decifra(b, chiaveViva); }).then(function (b) { return JSON.parse(testo(b)); });
        });
      } else {
        letta = fetch('dati/libri/' + id + '/apertura.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : null; });
      }
      return letta.then(function (a) {
        if (!a || !a.pagine || !a.pagine.length || !(a.larga > 0) || !(a.alta > 0)) return null;
        var tipo = /^image\/[a-z]+$/.test(a.tipo || '') ? a.tipo : 'image/webp';
        return { larga: a.larga, alta: a.alta, pagine: a.pagine.map(function (p) { return 'data:' + tipo + ';base64,' + p; }) };
      }).catch(function () { return null; });
    },
    // La chiave scritta dal lettore: la si prova sull'indice e, se lo apre, resta nella memoria del dispositivo.
    apri: function (scritta) {
      var esa = String(scritta || '').replace(/\s+/g, '').toLowerCase();
      if (!/^[0-9a-f]{64}$/.test(esa)) return Promise.reject(guasto('chiave'));
      return leggiIndice(esa).then(function () {
        window.Memoria.scrivi(CHIAVE, esa);
        catalogoLetto = null; indiceLetto = null; copertineLette = null;
      });
    },
    // Tutti i file sul dispositivo, per leggere senza rete; quelli che l'indice non nomina più vengono tolti.
    // avanza(fatti, totale) viene chiamata a ogni file. Restituisce null dove la scorta non c'è.
    tieniTutto: function (avanza) {
      if (!cifrati || !indiceLetto) return Promise.resolve(null);
      return Promise.all([indiceLetto, scorta()]).then(function (r) {
        var ix = r[0], c = r[1];
        if (!c) return null;
        var nomi = [ix.copertine].concat(Object.keys(ix.libri).map(function (k) { return ix.libri[k]; }))
          .concat(Object.keys(ix.aperture || {}).map(function (k) { return ix.aperture[k]; }));
        var vivi = {}, fatti = 0, mancanti = [];
        vivi[DATI + 'indice.bin'] = true;
        nomi.forEach(function (n) { vivi[DATI + n + '.bin'] = true; });
        return c.keys().then(function (richieste) {
          var presenti = {};
          richieste.forEach(function (q) {
            var p = DATI + q.url.split('/' + DATI).pop();
            if (vivi[p]) presenti[p] = true; else c.delete(q).catch(nulla);
          });
          nomi.forEach(function (n) { if (presenti[DATI + n + '.bin']) fatti++; else mancanti.push(n); });
          if (avanza) avanza(fatti, nomi.length);
          var prossimo = function () {
            var n = mancanti.shift();
            if (!n) return Promise.resolve();
            return prendi(n).then(function () { fatti++; if (avanza) avanza(fatti, nomi.length); }).then(prossimo);
          };
          return Promise.all([prossimo(), prossimo(), prossimo()]);
        }).then(function () { return { fatti: fatti, totale: nomi.length }; });
      });
    }
  };
})();
