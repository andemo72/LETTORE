/* Lettore - app di lettura vocale offline (PWA) */
(function () {
  'use strict';
  /* v194 */ var cspV = [];
  document.addEventListener('securitypolicyviolation', function (e) {
    var k = (e.effectiveDirective || e.violatedDirective) + ' ' + String(e.blockedURI || '').slice(0, 60); /* v195 */
    if (e.sourceFile) { var f = String(e.sourceFile); k += ' da ' + (f.indexOf('blob:') === 0 ? 'blob' : (f.split('?')[0].split('/').pop() || 'pagina').slice(0, 40)) + ':' + e.lineNumber + ':' + e.columnNumber; }
    if (!cspV.some(function (v) { return v.indexOf(k + ' @') === 0; }) && cspV.length < 20) { var d = new Date(); cspV.push(k + ' @' + ('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2)); try { showDiag(); } catch (x) {} }
  });
  /* v197 comune: avviso a schermo quando il regolamento blocca davvero qualcosa */
  var avvisoFatto = false, provaVista = false, avvbtn = document.getElementById('avvbtn');
  function avvisiOn() { try { return localStorage.getItem('lettoreAvvisi') !== 'no'; } catch (x) { return true; } }
  function avvTesto() { if (avvbtn) avvbtn.textContent = 'Avvisi di protezione: ' + (avvisiOn() ? 'Sì' : 'No'); }
  if (avvbtn) avvbtn.onclick = function () { try { localStorage.setItem('lettoreAvvisi', avvisiOn() ? 'no' : 'si'); } catch (x) {} avvTesto(); };
  avvTesto();
  document.addEventListener('securitypolicyviolation', function (e) {
    var dir = e.effectiveDirective || e.violatedDirective, uri = String(e.blockedURI || '');
    if (dir === 'connect-src' && uri.indexOf('data') === 0 && !provaVista) { provaVista = true; return; } /* la prova finta */
    if (e.disposition === 'report' || avvisoFatto || !avvisiOn()) return;
    avvisoFatto = true;
    var b = document.createElement('div'), t = document.createElement('div'), p = document.createElement('div'), c = document.createElement('button');
    b.style.cssText = 'position:fixed;left:16px;right:16px;top:30%;z-index:99999;background:#14161a;color:#fff;border:2px solid #ffb454;border-radius:12px;padding:16px';
    t.textContent = 'Protezione attiva: ho bloccato un\'operazione non prevista. Se qualcosa non funziona, fai uno screenshot di questo avviso e mandalo ad Andrea.';
    p.style.cssText = 'font-size:12px;opacity:.7;margin:10px 0;word-break:break-all';
    p.textContent = 'v197 · ' + dir + ' ' + uri.slice(0, 60) + ' · ' + String(e.sourceFile || '').split('?')[0].split('/').pop().slice(0, 40) + ':' + (e.lineNumber || 0);
    c.textContent = 'Chiudi'; c.style.cssText = 'width:100%;padding:12px';
    c.onclick = function () { b.parentNode.removeChild(b); };
    b.appendChild(t); b.appendChild(p); b.appendChild(c); document.body.appendChild(b);
  });
  try { fetch('data:,prova').catch(function () {}); } catch (x) {}

  // ---------- Piccole utilità ----------
  function $(id) { return document.getElementById(id); }
  var PAGE = 60; // frasi mostrate per "pagina" sullo schermo

  // ---------- Database (IndexedDB = armadietto interno dell'app) ----------
  var db;
  function openDB() {
    return new Promise(function (res, rej) {
      var r = indexedDB.open('lettore', 1);
      r.onupgradeneeded = function () {
        var d = r.result;
        d.createObjectStore('books', { keyPath: 'id' });
        d.createObjectStore('texts', { keyPath: 'id' });
      };
      r.onsuccess = function () { db = r.result; res(); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function dbPut(store, obj) {
    return new Promise(function (res, rej) {
      var t = db.transaction(store, 'readwrite');
      t.objectStore(store).put(obj);
      t.oncomplete = res; t.onerror = function () { rej(t.error); };
    });
  }
  function dbGet(store, id) {
    return new Promise(function (res, rej) {
      var q = db.transaction(store).objectStore(store).get(id);
      q.onsuccess = function () { res(q.result); };
      q.onerror = function () { rej(q.error); };
    });
  }
  function dbAll(store) {
    return new Promise(function (res, rej) {
      var q = db.transaction(store).objectStore(store).getAll();
      q.onsuccess = function () { res(q.result); };
      q.onerror = function () { rej(q.error); };
    });
  }
  function dbDel(store, id) {
    return new Promise(function (res, rej) {
      var t = db.transaction(store, 'readwrite');
      t.objectStore(store).delete(id);
      t.oncomplete = res; t.onerror = function () { rej(t.error); };
    });
  }

  // ---------- Estrazione del testo dai file ----------
  function cleanText(t) {
    try { t = t.normalize('NFKC'); } catch (e) {}
    return t.replace(/\r/g, '')
      .replace(/[\u00ad\u200b-\u200d\u2060\ufeff]/g, '')
      .replace(/[ \t ]+/g, ' ')
      .replace(/ *\n */g, '\n')
      .replace(/\n{3,}/g, '\n\n')
      .trim();
  }

  function readTxt(file) { return file.text(); }

  function readHtmlString(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    return htmlDocToText(doc);
  }
  function htmlDocToText(doc) {
    var bad = doc.querySelectorAll('script,style,nav');
    for (var i = 0; i < bad.length; i++) bad[i].remove();
    var els = doc.querySelectorAll('p,h1,h2,h3,h4,h5,h6,li,div,br,tr');
    for (var j = 0; j < els.length; j++) els[j].appendChild(doc.createTextNode('\n'));
    return (doc.body ? doc.body.textContent : doc.textContent) || '';
  }

  /* v190: Mammoth 1.13.1 (lettore dei file Word) */
  /* v191: tolta da engine.js la voce non ufficiale Miro (codice non usato) */
  /* v192: tolto test.html (pagina di prova Piper non usata dall'app) */
  /* v193: controllo sha256 dei file delle voci Piper prima di salvarli */
  /* v194: regolamento CSP in sola segnalazione */
  /* v195: registro segnalazioni con origine e momento */
  /* v196: lasciapassare blob solo all'operaio voce */
  /* v197: regolamento che blocca + avviso */
  function readDocx(file) {
    return file.arrayBuffer().then(function (buf) {
      return mammoth.extractRawText({ arrayBuffer: buf });
    }).then(function (r) { return r.value; });
  }

  function romanVal(t) { var m = { i: 1, v: 5, x: 10, l: 50, c: 100, d: 500, m: 1000 }, s = t.toLowerCase(), tot = 0, i, a, b; for (i = 0; i < s.length; i++) { a = m[s.charAt(i)]; b = m[s.charAt(i + 1)] || 0; tot += a < b ? -a : a; } return tot > 0 ? tot : null; }
  function pgVal(str) {
    var t = str.replace(/^\s+|\s+$/g, ''), m;
    if ((m = /^(\d{1,4})$/.exec(t))) return parseInt(m[1], 10);
    if ((m = /^(?:pag\.?|pagina|p\.)\s*(\d{1,4})$/i.exec(t))) return parseInt(m[1], 10);
    if ((m = /^[-\u2013\u2014]\s*(\d{1,4})\s*[-\u2013\u2014]$/.exec(t))) return parseInt(m[1], 10);
    if ((m = /^(\d{1,4})\s*\/\s*\d{1,4}$/.exec(t))) return parseInt(m[1], 10);
    if (/^([ivxlcdm]{1,7}|[IVXLCDM]{1,7})$/.test(t)) return romanVal(t);
    return null;
  }
  function buildPdf(raw) {
    var N = raw.length, r, k, j, q, g, A = 0, groups = [], zones = []; window.__hy = raw; /* v51e diagnostica */
    for (r = 0; r < N; r++) {
      for (k = 0; k < raw[r].it.length; k++) {
        q = raw[r].it[k];
        if (q.x === null || !raw[r].w || !raw[r].h) continue;
        var v = pgVal(q.s);
        if (v === null) continue;
        q.v = v; q.fx = q.x / raw[r].w; q.fy = q.y / raw[r].h; q.c = true;
      }
    }
    for (r = 0; r < N; r++) {
      if (raw[r].n < 3 || raw[r].n > 32) continue;
      A++;
      for (k = 0; k < raw[r].it.length; k++) {
        q = raw[r].it[k];
        if (!q.c) continue;
        g = null;
        for (j = 0; j < groups.length; j++) { if (Math.abs(groups[j].fx - q.fx) <= 0.03 && Math.abs(groups[j].fy - q.fy) <= 0.02) { g = groups[j]; break; } }
        if (!g) { g = { fx: q.fx, fy: q.fy, m: [] }; groups.push(g); }
        g.m.push({ n: raw[r].n, v: q.v });
      }
    }
    if (A >= 3) {
      groups.forEach(function (g) {
        var pc = {}, D = 0, multi = 0, offs = {}, best = 0, bestOff = 0, par = null, same = true, exp = 0, i, key;
        g.m.forEach(function (e) {
          if (!pc[e.n]) { pc[e.n] = 0; D++; }
          pc[e.n]++;
          key = e.v - e.n; offs[key] = (offs[key] || 0) + 1;
          if (par === null) par = e.n % 2; else if (par !== e.n % 2) same = false;
        });
        for (key in pc) { if (pc[key] > 1) multi++; }
        for (key in offs) { if (offs[key] > best) { best = offs[key]; bestOff = parseInt(key, 10); } }
        if (same) { for (i = 0; i < N; i++) { if (raw[i].n >= 3 && raw[i].n <= 32 && raw[i].n % 2 === par) exp++; } } else exp = A;
        if (D >= 3 && D >= 0.6 * exp && multi <= 0.1 * D && best >= 0.8 * g.m.length) { g.d = D; g.off = bestOff; zones.push(g); }
      });
      zones.sort(function (a, b) { return b.d - a.d; });
      zones = zones.slice(0, 2);
    }
    window.__zone = zones.map(function (z) { return 'x=' + Math.round(z.fx * 100) + '% y=' + Math.round(z.fy * 100) + '% pagine=' + z.d + ' offset=' + z.off; });
    var g59 = [], thr59 = 24, a59, b59, y59, d59;
    for (a59 = 0; a59 < N; a59++) { y59 = []; for (b59 = 0; b59 < raw[a59].it.length; b59++) { if (raw[a59].it[b59].e && raw[a59].it[b59].y !== null) y59.push(raw[a59].it[b59].y); } for (b59 = 1; b59 < y59.length; b59++) { d59 = Math.abs(y59[b59 - 1] - y59[b59]); if (d59 > 3 && d59 < 200) g59.push(d59); } }
    if (g59.length > 50) { g59.sort(function (a, b) { return a - b; }); thr59 = 1.7 * g59[Math.floor(g59.length / 2)]; }
    var out = [];
    for (r = 0; r < N; r++) {
      var s = '';
      var ls59 = true, ly59 = null; /* v59 salto verticale */
      for (k = 0; k < raw[r].it.length; k++) {
        q = raw[r].it[k];
        if (ls59 && q.y !== null) { if (ly59 !== null && Math.abs(q.y - ly59) > thr59) s += '\u0002'; ly59 = q.y; ls59 = false; }
        if (q.e) ls59 = true;
        if (q.c) {
          var inz = false;
          for (j = 0; j < zones.length; j++) { if (Math.abs(zones[j].fx - q.fx) <= 0.03 && Math.abs(zones[j].fy - q.fy) <= 0.02) { inz = true; break; } }
          if (inz) continue;
        }
        var pv = k > 0 ? raw[r].it[k - 1] : null, tx = q.s;
        if (pv && !pv.e && /^(ffi|ffl|ff|fi|fl)$/.test(pv.s) && /^\s/.test(tx) && Math.abs((q.y || 0) - (pv.y || 0)) < 2) tx = tx.replace(/^\s+/, ''); /* v48 ligature */
        s += tx + (q.e ? ((/[A-Za-z\u00C0-\u00FF]-\s*$/.test(q.s) || (/^\s*-\s*$/.test(q.s) && /[A-Za-z\u00C0-\u00FF]$/.test(s.replace(/\s+$/, ''))) || (q.s === '' && /[A-Za-z\u00C0-\u00FF]-$/.test(s))) ? '\u0001' : ' ') : '');
      }
      /* v69 spenta per prova: s = s.replace(/(?<=[a-z\u00E0-\u00FF])I/g, 'i'); */
      out.push({ label: 'Pagina ' + raw[r].n, p: raw[r].n, text: s.replace(/\s*-\s*\u0001\s*(?=[A-Za-z\u00C0-\u00FF])/g, '').replace(/\u0001/g, '').replace(/\s+/g, ' ').replace(/ ?\u0002 ?/g, '\n').trim() });
    }
    return out;
  }
  /* v142 copertina: foto in piccolo della pagina 1 del PDF (comune) */
  var coverTmp = null;
  function coverOf(pdf) {
    return pdf.getPage(1).then(function (p) {
      var v0 = p.getViewport({ scale: 1 });
      var v = p.getViewport({ scale: 120 / v0.width });
      var cv = document.createElement('canvas');
      cv.width = Math.round(v.width); cv.height = Math.round(v.height);
      var cx = cv.getContext('2d');
      cx.fillStyle = '#ffffff'; cx.fillRect(0, 0, cv.width, cv.height);
      return p.render({ canvasContext: cx, viewport: v }).promise.then(function () { return cv.toDataURL('image/jpeg', 0.7); });
    }).catch(function () { return null; });
  }
  /* v189: PDF.js 6.5.438 (legacy), caricato solo quando si apre un PDF */
  function loadPdfLib() {
    if (window.pdfjsLib) return Promise.resolve();
    return import('./lib/pdf.min.mjs').then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = new URL('lib/pdf.worker.min.mjs', document.baseURI).href;
    }).catch(function () {
      throw new Error("Il lettore dei PDF non si è caricato. Chiudi e riapri l'app con internet acceso e riprova.");
    });
  }
  function readPdf(file, onProgress) {
    return loadPdfLib().then(function () { return file.arrayBuffer(); }).then(function (buf) {
      // v188: spenge l'esecuzione di codice dentro i PDF (mitigazione CVE-2024-4367)
      return pdfjsLib.getDocument({ data: buf, isEvalSupported: false, useWorkerFetch: true, wasmUrl: new URL('lib/wasm/', document.baseURI).href }).promise;
    }).then(function (pdf) {
      var out = [];
      function page(n) {
        if (n > pdf.numPages) return Promise.resolve((window.__rawUltimo = pdf.__raw, buildPdf(pdf.__raw || [])));
        onProgress('PDF: pagina ' + n + ' di ' + pdf.numPages);
        return pdf.getPage(n).then(function (p) { return p.getTextContent().then(function (tc) { tc.__h = p.getViewport({ scale: 1 }).height; tc.__w = p.getViewport({ scale: 1 }).width; return tc; }); })
          .then(function (tc) {
            if (n <= 60) { window.__margini = window.__margini || []; tc.items.forEach(function (it) { if (it.transform && it.str.trim()) { var y = it.transform[5], h = tc.__h; if (/^\s*(\d{1,4}|[ivxlcIVXLC]{1,6})\s*$/.test(it.str) || y < h * 0.08) window.__margini.push(n + ' | x=' + Math.round(it.transform[4]) + ' y=' + Math.round(y) + ' h=' + Math.round(h) + ' | ' + JSON.stringify(it.str.slice(0, 40))); } }); }
            var rw = [];
            for (var i = 0; i < tc.items.length; i++) { var it = tc.items[i]; rw.push({ s: it.str, e: it.hasEOL, x: it.transform ? it.transform[4] : null, y: it.transform ? it.transform[5] : null, h: it.height, w: it.width, f: it.fontName }); }
            (pdf.__raw = pdf.__raw || []).push({ n: n, h: tc.__h, w: tc.__w, it: rw });
            return page(n + 1);
          });
      }
      return coverOf(pdf).then(function (c) { coverTmp = c; return page(1); });
    });
  }

  function readEpub(file, setTitle) {
    return file.arrayBuffer().then(function (buf) { return JSZip.loadAsync(buf); })
      .then(function (zip) {
        return zip.file('META-INF/container.xml').async('string').then(function (c) {
          var cdoc = new DOMParser().parseFromString(c, 'application/xml');
          var rf = cdoc.querySelector('rootfile');
          var opfPath = rf.getAttribute('full-path');
          return zip.file(opfPath).async('string').then(function (opf) {
            var odoc = new DOMParser().parseFromString(opf, 'application/xml');
            var tEl = odoc.getElementsByTagName('dc:title')[0];
            if (tEl && tEl.textContent.trim()) setTitle(tEl.textContent.trim());
            var base = opfPath.indexOf('/') >= 0 ? opfPath.substring(0, opfPath.lastIndexOf('/') + 1) : '';
            var man = {};
            var items = odoc.querySelectorAll('manifest > item, manifest item');
            for (var i = 0; i < items.length; i++) man[items[i].getAttribute('id')] = items[i].getAttribute('href');
            var refs = odoc.querySelectorAll('spine > itemref, spine itemref');
            var paths = [];
            for (var k = 0; k < refs.length; k++) {
              var h = man[refs[k].getAttribute('idref')];
              if (h) paths.push(base + decodeURIComponent(h.split('#')[0]));
            }
            var out = [];
            function next(n) {
              if (n >= paths.length) return Promise.resolve(out);
              var f = zip.file(paths[n]);
              if (!f) return next(n + 1);
              return f.async('string').then(function (x) {
                var d = new DOMParser().parseFromString(x, 'text/html');
                out.push({ label: 'c', p: 0, text: htmlDocToText(d) });
                return next(n + 1);
              });
            }
            return next(0);
          });
        });
      });
  }

  // ---------- Importazione ----------
  function setStatus(msg) {
    var s = $('status');
    s.textContent = msg || '';
    s.style.display = msg ? 'block' : 'none';
  }

  function importFile(file) {
    var name = file.name || 'Senza titolo';
    var ext = (name.split('.').pop() || '').toLowerCase();
    var title = name.replace(/\.[^.]+$/, '');
    var kind = 'sez';
    var p;
    function one(t) { return [{ label: '', p: 0, text: t }]; }
    setStatus('Leggo: ' + name + ' …');
    if (ext === 'mp3') { /* v80 */
      var mid = 'b' + Date.now() + Math.floor(Math.random() * 1000);
      return file.arrayBuffer().then(function (buf) {
        return dbPut('texts', { id: mid, blob: new Blob([buf], { type: 'audio/mpeg' }) });
      }).then(function () {
        return dbPut('books', { id: mid, title: title, pos: 0, total: 0, kind: 'mp3',
          marks: [], added: Date.now(), last: Date.now() });
      });
    }
    if (ext === 'pdf') { kind = 'pdf'; coverTmp = null; p = readPdf(file, setStatus); }
    else if (ext === 'docx') p = readDocx(file).then(one);
    else if (ext === 'epub') { kind = 'epub'; p = readEpub(file, function (t) { title = t; }); }
    else if (ext === 'html' || ext === 'htm') p = file.text().then(readHtmlString).then(one);
    else if (ext === 'doc') return Promise.reject(new Error('Il vecchio formato .doc non è supportato: salvalo come .docx da Word/Pages.'));
    else p = readTxt(file).then(one);
    return p.then(function (secs) {
      var parts = [], marks = [], n = 0, k = 0;
      secs.forEach(function (sc) {
        var c = cleanText(sc.text);
        if (!c) return;
        var cnt = splitSentences(c).length;
        if (!cnt) return;
        if (kind === 'pdf') marks.push({ n: sc.label, p: sc.p, i: n });
        else if (kind === 'epub') { k++; marks.push({ n: 'Capitolo ' + k, p: k, i: n }); }
        parts.push(c); n += cnt;
      });
      var text = parts.join('\n\n');
      if (text.length < 20) throw new Error('Nessun testo trovato (forse è un PDF scansionato, cioè fatto di sole immagini).');
      var id = 'b' + Date.now() + Math.floor(Math.random() * 1000);
      var total = splitSentences(text).length;
      return dbPut('texts', { id: id, text: text }).then(function () {
        return dbPut('books', { id: id, title: title, pos: 0, total: total, kind: kind, cover: (kind === 'pdf' ? coverTmp : null),
          marks: marks, added: Date.now(), last: Date.now() });
      });
    });
  }

  // ---------- Articoli di giornale ----------
  var ARTICLE_PROXY = 'https://lettore-articoli-bbc4.topaus123.workers.dev/';
  var JUNK_TAGS = 'script,style,noscript,template,nav,header,footer,aside,form,iframe,svg,button,select,figure,dialog,[hidden],[aria-hidden="true"]';
  var JUNK_RE = /(^|[\s_-])(comments?|commenti|share|social|related|correlat\w*|newsletter|cookie|consent|banner|advert\w*|ads?|promo\w*|sidebar|breadcrumb\w*|subscribe|outbrain|taboola|widget|popup|modal|tags?|author-box|read-more|more-news)($|[\s_-])/i;
  var BOILER_RE = /^(leggi anche|leggi tutto|continua a leggere|iscriviti|accedi|abbonati|registrati|pubblicit[aà]|advertisement|condividi|seguici|ti potrebbe interessare|potrebbe interessarti|©|copyright|tutti i diritti)/i;

  function linkLen(el) {
    var as = el.querySelectorAll('a'), n = 0, i;
    for (i = 0; i < as.length; i++) n += as[i].textContent.length;
    return n;
  }
  function articleTitle(doc) {
    var m = doc.querySelector('meta[property="og:title"]') || doc.querySelector('meta[name="twitter:title"]');
    var t = (m && m.getAttribute('content')) || '';
    if (!t) { var h = doc.querySelector('h1'); t = h ? h.textContent : ''; }
    if (!t) t = doc.title || '';
    t = t.replace(/\s+/g, ' ').trim();
    var parts = t.split(/\s+[|–—]\s+/);
    if (parts[0].length >= 15) t = parts[0];
    return t.slice(0, 160) || 'Articolo';
  }
  // molti giornali inseriscono il testo intero in un blocco "articleBody" (dati per i motori di ricerca)
  function ldBody(doc) {
    var best = '', nodes = doc.querySelectorAll('script[type="application/ld+json"]'), n;
    function walk(o, depth) {
      if (!o || depth > 6 || typeof o !== 'object') return;
      if (Object.prototype.toString.call(o) === '[object Array]') { for (var i = 0; i < o.length; i++) walk(o[i], depth + 1); return; }
      if (typeof o.articleBody === 'string' && o.articleBody.length > best.length) best = o.articleBody;
      for (var k in o) { if (o[k] && typeof o[k] === 'object') walk(o[k], depth + 1); }
    }
    for (n = 0; n < nodes.length; n++) { try { walk(JSON.parse(nodes[n].textContent), 0); } catch (e) {} }
    if (/<\w+[^>]*>/.test(best)) best = readHtmlString('<body>' + best + '</body>');
    return best;
  }
  // cerca il contenitore con più paragrafi "veri" e ne tiene solo il testo
  function domBody(doc) {
    var i, j, el, junk = doc.querySelectorAll(JUNK_TAGS);
    for (i = 0; i < junk.length; i++) if (junk[i].parentNode) junk[i].parentNode.removeChild(junk[i]);
    var all = doc.querySelectorAll('[class],[id]');
    for (i = 0; i < all.length; i++) {
      el = all[i];
      if (!el.parentNode) continue;
      var tg = el.tagName;
      if (tg === 'ARTICLE' || tg === 'MAIN' || tg === 'BODY' || tg === 'HTML') continue;
      var ci = (el.getAttribute('class') || '') + ' ' + (el.id || '');
      if (JUNK_RE.test(ci) && !el.querySelector('article')) el.parentNode.removeChild(el);
    }
    var ps = doc.querySelectorAll('p'), nodes = [], scores = [];
    function add(node, s) { var ix = nodes.indexOf(node); if (ix < 0) { nodes.push(node); scores.push(s); } else scores[ix] += s; }
    for (i = 0; i < ps.length; i++) {
      var tx = ps[i].textContent.replace(/\s+/g, ' ').trim();
      if (tx.length < 40 || linkLen(ps[i]) > tx.length * 0.5) continue;
      var s = 1 + (tx.split(',').length - 1) + Math.min(Math.floor(tx.length / 100), 3);
      var par = ps[i].parentNode;
      if (par) { add(par, s); if (par.parentNode) add(par.parentNode, s / 2); }
    }
    var best = null, bestScore = 0;
    for (i = 0; i < nodes.length; i++) if (scores[i] > bestScore) { bestScore = scores[i]; best = nodes[i]; }
    if (!best) return '';
    var up = true;
    while (up && best.parentNode && best.parentNode.tagName !== 'BODY' && best.parentNode.tagName !== 'HTML') {
      var pix = nodes.indexOf(best.parentNode);
      if (pix >= 0 && scores[pix] >= bestScore * 0.75) { best = best.parentNode; bestScore = scores[pix]; } else up = false;
    }
    while (best.tagName === 'SECTION' && best.parentNode && best.parentNode.tagName !== 'BODY' && best.parentNode.tagName !== 'HTML') {
      var kids = best.parentNode.children, ns = 0, q;
      for (q = 0; q < kids.length; q++) if (kids[q].tagName === 'SECTION') ns++;
      if (best.parentNode.tagName === 'SECTION' || ns >= 2) best = best.parentNode; else break;
    }
    var out = [], seen = {}, els = best.querySelectorAll('p,h2,h3,h4,blockquote,li');
    for (j = 0; j < els.length; j++) {
      el = els[j];
      var t = el.textContent.replace(/\s+/g, ' ').trim(), tag = el.tagName;
      if (!t || seen[t]) continue;
      if (tag === 'BLOCKQUOTE' && el.querySelector('p')) continue;
      if (tag === 'LI' && t.length < 60) continue;
      if (/^H\d$/.test(tag)) { if (t.length < 5 || t.length > 140) continue; }
      else if (t.length < 25) continue;
      if (linkLen(el) > t.length * 0.5 || BOILER_RE.test(t)) continue;
      seen[t] = 1; out.push(t);
    }
    return out.join('\n\n');
  }
  function extractArticle(html) {
    var doc = new DOMParser().parseFromString(html, 'text/html');
    var title = articleTitle(doc);
    var ld = cleanText(ldBody(doc)), dom = '';
    try { dom = domBody(doc); } catch (e) {}
    var body = (ld.length >= 600 && ld.length >= dom.length * 0.7) || !dom ? ld : dom;
    if (body.slice(0, title.length) === title) body = body.slice(title.length).trim();
    return { title: title, text: title + '.\n\n' + body, chars: body.length };
  }
  function decodeHtml(buf, ct) {
    var m = /charset=([\w-]+)/i.exec(ct || ''), cs = m ? m[1] : '', i;
    if (!cs) {
      var u8 = new Uint8Array(buf, 0, Math.min(buf.byteLength, 3000)), head = '';
      for (i = 0; i < u8.length; i++) head += String.fromCharCode(u8[i]);
      var m2 = /charset=["']?([\w-]+)/i.exec(head);
      cs = m2 ? m2[1] : 'utf-8';
    }
    try { return new TextDecoder(cs).decode(buf); } catch (e) { return new TextDecoder('utf-8').decode(buf); }
  }
  function fetchArticle(raw) {
    var url = (raw || '').trim();
    if (!/^https?:\/\//i.test(url)) {
      if (/^[\w-]+(\.[\w-]+)+/.test(url)) url = 'https://' + url;
      else return Promise.reject(new Error('Incolla un indirizzo che inizi con https://'));
    }
    url = url.replace(/^http:\/\//i, 'https://');
    var ctl = window.AbortController ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctl) ctl.abort(); }, 20000);
    return fetch(ARTICLE_PROXY + '?url=' + encodeURIComponent(url), ctl ? { signal: ctl.signal } : {})
      .then(function (res) {
        if (!res.ok) {
          return res.json().catch(function () { return {}; }).then(function (j) { throw new Error((j && j.error) || ('Errore ' + res.status)); });
        }
        var ct = res.headers.get('Content-Type') || '';
        return res.arrayBuffer().then(function (buf) { return decodeHtml(buf, ct); });
      })
      .then(function (html) { clearTimeout(timer); return extractArticle(html); },
        function (e) {
          clearTimeout(timer);
          if (e && e.name === 'AbortError') throw new Error('Il sito ci mette troppo a rispondere.');
          if (e instanceof TypeError) throw new Error('Non riesco a contattare il servizio. Controlla la connessione.');
          throw e;
        });
  }
  function saveTextBook(title, raw, src) {
    var text = cleanText(raw), total = splitSentences(text).length;
    if (text.length < 20 || !total) return Promise.reject(new Error('Nessun testo trovato.'));
    var id = 'b' + Date.now() + Math.floor(Math.random() * 1000);
    return dbPut('texts', { id: id, text: text }).then(function () {
      return dbPut('books', { id: id, title: title, pos: 0, total: total, kind: 'sez', marks: [],
        added: Date.now(), last: Date.now(), src: src || '' });
    });
  }
  // ---------- fine articoli ----------

  // ---------- Divisione in frasi ----------
  function splitSentences(text) {
    var out = [];
    var paras = text.split(/\n+/);
    for (var p = 0; p < paras.length; p++) {
      var para = paras[p].trim();
      if (!para) continue;
      var parts = para.match(/[\s\S]+?(?:[.!?…]+["'»”’)\]]*(?=\s|$)|$)/g) || [para];
      var first = true;
      for (var i = 0; i < parts.length; i++) {
        var s = parts[i].trim();
        if (!s) continue;
        var chunks = chunkLong(s);
        for (var c = 0; c < chunks.length; c++) {
          out.push({ t: chunks[c], br: first });
          first = false;
        }
      }
    }
    return out;
  }
  var HEAD_END = /(?:[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ'’]+\s+){1,8}pag\.?$/;
  var HEAD_IN = /(?:[A-ZÀ-ÖØ-Þ][A-ZÀ-ÖØ-Þ'’]+\s+){1,8}pag\.\s*\d{1,4}\b\s*/g;
  function markNotes(list) {
    var off = [], pos = 0, i, k, j, m, re;
    for (i = 0; i < list.length; i++) { off.push(pos); pos += list[i].t.length + 1; }
    var J = list.map(function (s) { return s.t; }).join(' ');
    var occ = [];
    for (i = 0; i < list.length; i++) {
      re = /\((\d{1,3})\)/g;
      while ((m = re.exec(list[i].t))) occ.push({ n: +m[1], i: i, p: off[i] + m.index, e: off[i] + m.index + m[0].length });
    }
    var runs = [], chain, last;
    k = 0;
    while (k < occ.length) {
      if (occ[k].n !== 1) { k++; continue; }
      chain = [occ[k]]; j = k + 1;
      while (j < occ.length) {
        last = chain[chain.length - 1];
        if (occ[j].p - last.p > 600) break;
        if (occ[j].n === last.n + 1) chain.push(occ[j]);
        j++;
      }
      if (chain.length >= 3) { runs.push(chain); k = j; } else k++;
    }
    var prevEnd = -1;
    runs.forEach(function (ch) {
      var body = {}, t, q, mm, found, from, to, raw, before, endIdx = ch[0].i, a = ch[0].i;
      var iL = ch[ch.length - 1].i, lastEnd = Math.min(list.length - 1, iL + 2);
      for (t = 0; t < ch.length; t++) {
        from = ch[t].e;
        to = t + 1 < ch.length ? ch[t + 1].p : off[lastEnd] + list[lastEnd].t.length;
        raw = J.substring(from, to).replace(/\s+[A-ZÀ-ÖØ-Þ]{3,}(?:\s+[A-ZÀ-ÖØ-Þ'’]{2,})+[\s\S]*$/, '');
        if (t === ch.length - 1) {
          raw = raw.slice(0, 900);
          for (q = a; q < list.length && off[q] < from + raw.length; q++) endIdx = q;
        }
        body[ch[t].n] = raw.replace(/(\p{Ll})-(\p{Ll})/gu, '$1$2').replace(/\s+/g, ' ').trim();
      }
      before = list[a].t.substr(0, ch[0].p - off[a]).replace(/\s*NOTE\s*$/i, '').trim();
      if (/[\p{L}\p{N}]/u.test(before)) list[a].x = before; else list[a].skip = true;
      for (q = a + 1; q <= endIdx; q++) list[q].skip = true;
      for (q = prevEnd + 1; q < a; q++) {
        if (list[q].skip) continue;
        re = /\((\d{1,3})\)/g; found = false;
        while ((mm = re.exec(list[q].t))) {
          if (body.hasOwnProperty(+mm[1])) {
            found = true;
            if (body[+mm[1]]) { (list[q].nt = list[q].nt || []).push(body[+mm[1]]); (list[q].nn = list[q].nn || []).push(+mm[1]); }
          }
        }
        if (found) list[q].rm = true;
      }
      prevEnd = endIdx;
    });
  }
  function markHeads(list) {
    for (var i = 0; i < list.length - 1; i++) {
      var t = list[i].t, nx = list[i + 1];
      if (HEAD_END.test(t) && /^\d{1,4}(\s|$)/.test(nx.t)) {
        list[i].x = t.replace(HEAD_END, '').trim();
        nx.x = nx.t.replace(/^\d{1,4}\s*/, '');
      }
    }
  }
  var HEAD_START = /^\d{1,4}\s+(?:(?:[«»“”]|[A-ZÀ-ÖØ-Þ0-9][A-ZÀ-ÖØ-Þ0-9'’,\-]*)\s+){3,}(?:\([a-zà-ÿ ]+\)\s*)?/;
  var PAGENUM_RE = /^[\s\-–—·•\[(]*(?:(?:[Pp][Aa][Gg](?:[Ii][Nn][Aa]|\.)?|[Pp]\.|[Pp][Aa][Gg][Ee])\s*)?(?:\d{1,6}(?:\s*(?:\/|[Dd][Ii]|[Oo][Ff])\s*\d{1,6})?|(?=[IVXLC]{2,}\s*[\])\-–—·•]*$)C{0,3}(?:XC|XL|L?X{0,3})(?:IX|IV|V?I{0,3}))\s*[\])\-–—·•]*$/; /* v64 */
  var ORE_RE = /^ore\s+\d{1,2}[:.]\d{2}\b/i;  /* v50: orari = testo vero */
  var FIRMA_RE = /^(?:[^,\d]{1,40},\s*\d{1,2}\s+\p{L}+\s+\d{4}.{0,20}|Giorgio Bongiovanni\s*)$/u;  /* v51: firme = testo vero */
  function markNoise(list) {
    var cnt = {}, seen = {}, i, k;
    function key(t) { var l = t.toLowerCase(); if (/^(capitolo|messaggio|parte|lettera|cap\.)/.test(l)) return l.replace(/\s+/g, ' ').trim(); return l.replace(/\d+/g, '#').replace(/\s+/g, ' ').trim(); }
    for (i = 0; i < list.length; i++) {
      var t = list[i].t;
      if (t.length > 90 || /[.!?…]["'»”’)\]]*$/.test(t)) continue;
      k = key(t); cnt[k] = (cnt[k] || 0) + 1;
    }
    for (i = 0; i < list.length; i++) {
      k = key(list[i].t);
      if (cnt[k] >= 3 && !ORE_RE.test(list[i].t.trim()) && !FIRMA_RE.test(list[i].t.trim())) { if (seen[k]) list[i].skip = true; else seen[k] = 1; }
    }
  }
  function chunkLong(s) {
    var MAX = 280;
    if (s.length <= MAX) return [s];
    var res = [], cur = '';
    var pieces = s.split(/(?<=[,;:])\s+/);
    for (var i = 0; i < pieces.length; i++) {
      var pc = pieces[i];
      if (pc.length > MAX) {
        if (cur) { res.push(cur); cur = ''; }
        var words = pc.split(' '), w = '';
        for (var k = 0; k < words.length; k++) {
          if ((w + ' ' + words[k]).length > MAX && w) { res.push(w); w = words[k]; }
          else w = w ? w + ' ' + words[k] : words[k];
        }
        if (w) res.push(w);
      } else if ((cur + ' ' + pc).length > MAX && cur) {
        res.push(cur); cur = pc;
      } else {
        cur = cur ? cur + ' ' + pc : pc;
      }
    }
    if (cur) res.push(cur);
    return res;
  }

  // ---------- Libreria ----------
  function showView(id) {
    $('v-lib').className = 'view' + (id === 'v-lib' ? ' on' : '');
    $('v-home').className = 'view' + (id === 'v-home' ? ' on' : ''); /* v165 */
    $('v-read').className = 'view' + (id === 'v-read' ? ' on' : '');
  }

  // ---- selezione multipla (v24) ----
  var selMode = false, sel = {}, rows = {}, selPushed = false, longFired = false;
  function selCount() { var n = 0; for (var k in sel) if (sel[k]) n++; return n; }
  function updateSel() {
    $('v-lib').classList.toggle('sel', selMode);
    $('list').classList.toggle('sel', selMode);
    var n = selCount(), tot = 0, id;
    for (id in rows) {
      tot++;
      rows[id].d.classList.toggle('picked', !!sel[id]);
      rows[id].c.textContent = sel[id] ? '✓' : '';
    }
    $('sel-del').textContent = '🗑 Elimina' + (n ? ' (' + n + ')' : '');
    $('sel-del').disabled = !n;
    $('sel-all').textContent = (tot && n === tot) ? 'Deseleziona tutto' : 'Seleziona tutto';
  }
  function selEnter(id) {
    selMode = true; sel = {}; sel[id] = true;
    if (!selPushed) { try { history.pushState({ s: 1 }, ''); selPushed = true; } catch (e) {} }
    try { if (navigator.vibrate) navigator.vibrate(25); } catch (e) {}
    updateSel();
  }
  function selExit(fromPop) {
    selMode = false; sel = {};
    updateSel();
    if (fromPop) selPushed = false;
    else if (selPushed) { selPushed = false; try { history.back(); } catch (e) {} }
  }
  function selToggle(id) {
    sel[id] = !sel[id];
    updateSel();
  }
  $('sel-cancel').onclick = function () { selExit(false); };
  $('sel-all').onclick = function () {
    var all = selCount() === Object.keys(rows).length;
    sel = {};
    if (!all) for (var id in rows) sel[id] = true;
    updateSel();
  };
  $('sel-del').onclick = function () {
    var ids = [], id;
    for (id in sel) if (sel[id] && rows[id]) ids.push(rows[id].id);
    if (!ids.length) return;
    var msg = ids.length === 1 ? 'Eliminare "' + rows[String(ids[0])].title + '"?' : 'Eliminare ' + ids.length + ' documenti? Non si può annullare.';
    if (!confirm(msg)) return;
    Promise.all(ids.map(function (i) { return Promise.all([dbDel('books', i), dbDel('texts', i)]); }))
      .then(function () { selExit(false); renderList(); });
  };

  function renderList() {
    dbAll('books').then(function (books) {
      books.sort(function (a, b) { return String(a.title || '').localeCompare(String(b.title || ''), 'it', { numeric: true, sensitivity: 'base' }) || ((b.last || 0) - (a.last || 0)); }); /* v187 comune: ordine alfabetico/numerico */
      if (curPage === undefined || curPage === 'In lettura') { books = books.filter(function (x) { return x.reading === true; }); }
      if (curPage === 'Lista testi') { books = books.filter(function (x) { return !x.folder && !x.fav && x.reading !== true; }); } /* v135 comune, v176 anche In lettura */
      if (curPage === 'Preferiti') { books = books.filter(function (x) { return x.fav === true; }); } /* v135 comune */
      var setFav = function (b, on) { /* v135 comune */
        dbGet('books', b.id).then(function (x) {
          if (!x) return;
          if (on) x.fav = true; else delete x.fav;
          return dbPut('books', x);
        }).then(renderList);
      };
      var blockWin = function () { /* v135 comune */
        var ov = document.createElement('div'); ov.id = 'rcov';
        var bx = document.createElement('div'); bx.id = 'rcbox';
        var h = document.createElement('h3'); h.textContent = 'Documento non leggibile da Preferiti perch\u00E9 gi\u00E0 In lettura'; bx.appendChild(h);
        var x = document.createElement('button'); x.textContent = 'OK'; x.className = 'lnk'; /* v136 comune */
        function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
        x.onclick = close; var ft = document.createElement('div'); ft.className = 'rcfoot'; ft.style.justifyContent = 'center'; ft.appendChild(x); bx.appendChild(ft); ov.appendChild(bx);
        ov.onclick = function (e) { if (e.target === ov) close(); };
        document.body.appendChild(ov);
      };
      var listWin = function (b) {
        var ov = document.createElement('div'); ov.id = 'rcov';
        var bx = document.createElement('div'); bx.id = 'rcbox';
        var h = document.createElement('h3'); h.textContent = b.title; bx.appendChild(h);
        function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
        function add(label, fn) {
          var x = document.createElement('button'); x.textContent = label;
          x.onclick = function () { close(); fn(); };
          bx.appendChild(x);
        }
        if (b.reading !== true) add('Metti in lettura', function () { b.reading = true; dbPut('books', b).then(renderList); });
        add('Inserisci in una raccolta', function () { openRaccolta(b); });
        add('Rinomina', function () { renameBook(b); });
        add('Elimina', function () {
          if (confirm('Eliminare "' + b.title + '" per sempre?')) {
            Promise.all([dbDel('books', b.id), dbDel('texts', b.id)]).then(renderList);
          }
        });
        add('Annulla', function () {});
        ov.appendChild(bx);
        ov.onclick = function (e) { if (e.target === ov) close(); };
        document.body.appendChild(ov);
      };
      var bookWin = function (b) {
        var ov = document.createElement('div'); ov.id = 'rcov';
        var bx = document.createElement('div'); bx.id = 'rcbox';
        var h = document.createElement('h3'); h.textContent = b.title; bx.appendChild(h);
        function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
        function add(label, fn) {
          var x = document.createElement('button'); x.textContent = label;
          x.onclick = function () { close(); fn(); };
          bx.appendChild(x);
        }
        if (b.reading !== true) add('Metti in lettura', function () { b.reading = true; dbPut('books', b).then(renderList); });
        add(b.fav ? 'Togli dai preferiti' : 'Aggiungi ai preferiti', function () { setFav(b, !b.fav); }); /* v135 comune */
        add('Togli dalla raccolta', function () { delete b.folder; dbPut('books', b).then(renderList); });
        add('Rinomina', function () { renameBook(b); });
        add('Elimina', function () {
          if (confirm('Eliminare "' + b.title + '" per sempre?')) {
            Promise.all([dbDel('books', b.id), dbDel('texts', b.id)]).then(renderList);
          }
        });
        add('Annulla', function () {});
        ov.appendChild(bx);
        ov.onclick = function (e) { if (e.target === ov) close(); };
        document.body.appendChild(ov);
      };
      if (curPage === 'Raccolte') {
        var names = [], cnt = {};
        books.forEach(function (x) {
          if (x.folder) { if (!cnt[x.folder]) { cnt[x.folder] = 0; names.push(x.folder); } cnt[x.folder]++; }
        });
        names.sort(function (p, q) { return String(p).localeCompare(String(q), 'it', { numeric: true, sensitivity: 'base' }); }); /* v187 comune */
        /* v131 comune: menu cartelle */
        var renameFolder = function (n) {
          renameWin(n, function (name) {
            if (name === n) return;
            if (cnt[name]) { alert('Esiste già una cartella con questo nome.'); return; }
            dbAll('books').then(function (bs) {
              return Promise.all(bs.filter(function (x) { return x.folder === n; }).map(function (x) { x.folder = name; return dbPut('books', x); }));
            }).then(renderList);
          });
        };
        var deleteFolder = function (n) {
          var k = cnt[n] || 0;
          if (!confirm('La cartella "' + n + '" contiene ' + k + (k === 1 ? ' documento' : ' documenti') + '. Verranno eliminati definitivamente, anche da Preferiti e In lettura. Per tenerne qualcuno, toglilo prima dalla cartella.')) return;
          dbAll('books').then(function (bs) {
            var jobs = [];
            bs.forEach(function (x) { if (x.folder === n) { jobs.push(dbDel('books', x.id)); jobs.push(dbDel('texts', x.id)); } });
            return Promise.all(jobs);
          }).then(renderList);
        };
        var folderItems = function (n) {
          return [
            ['Apri', function () { curFolder = n; pgTitle.textContent = '\u2190 Raccolte \u00B7 ' + n; renderList(); }],
            ['Rinomina', function () { renameFolder(n); }],
            ['Elimina la cartella', function () { deleteFolder(n); }],
            ['Annulla', function () {}]
          ];
        };
        var folderWin = function (n) {
          var ov = document.createElement('div'); ov.id = 'rcov';
          var bx = document.createElement('div'); bx.id = 'rcbox';
          var h = document.createElement('h3'); h.textContent = n; bx.appendChild(h);
          function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
          folderItems(n).forEach(function (it) {
            var x = document.createElement('button'); x.textContent = it[0];
            x.onclick = function () { close(); it[1](); };
            bx.appendChild(x);
          });
          ov.appendChild(bx);
          ov.onclick = function (e) { if (e.target === ov) close(); };
          document.body.appendChild(ov);
        };
        if (curFolder && !cnt[curFolder]) { curFolder = null; pgTitle.textContent = 'Raccolte'; }
        if (!curFolder) {
          var fbox = $('list'); fbox.innerHTML = ''; rows = {};
          if (selMode) selExit(false);
          if (!names.length) {
            fbox.innerHTML = '<div class="empty"><b>Nessuna raccolta ancora.</b></div>';
            return;
          }
          names.forEach(function (n) {
            var fd = document.createElement('div'); fd.className = 'book';
            var ft = document.createElement('div'); ft.className = 't';
            var fb = document.createElement('b'); fb.textContent = '\uD83D\uDCDA ' + n;
            var fs = document.createElement('small'); fs.textContent = cnt[n] + (cnt[n] === 1 ? ' libro' : ' libri') + ' \u203A';
            ft.appendChild(fb); ft.appendChild(fs);
            var fw = document.createElement('div'); fw.className = 'bw'; fw.appendChild(ft);
            var fact = document.createElement('div'); fact.className = 'act';
            var mnuF = document.createElement('button'); mnuF.className = 'mnu'; mnuF.textContent = '\u22EE'; mnuF.setAttribute('aria-label', 'Menu');
            fact.appendChild(mnuF); fw.appendChild(fact);
            fd.appendChild(fw);
            fd.onclick = function () { folderWin(n); };
            mnuF.onclick = function (e) {
              e.stopPropagation();
              var old = document.getElementById('bkmenu');
              if (old) { old.parentNode.removeChild(old); if (old._for === mnuF) return; }
              var m = document.createElement('div'); m.id = 'bkmenu'; m._for = mnuF;
              function closeM() {
                if (m.parentNode) m.parentNode.removeChild(m);
                document.removeEventListener('click', closeM);
              }
              folderItems(n).forEach(function (it) {
                var x = document.createElement('button'); x.textContent = it[0];
                x.onclick = function () { closeM(); it[1](); };
                m.appendChild(x);
              });
              document.body.appendChild(m);
              var r = mnuF.getBoundingClientRect();
              m.style.right = (window.innerWidth - r.right) + 'px';
              m.style.top = (r.bottom + 4) + 'px';
              if (r.bottom + 4 + m.offsetHeight > window.innerHeight) m.style.top = Math.max(4, r.top - 4 - m.offsetHeight) + 'px';
              document.addEventListener('click', closeM);
            };
            fbox.appendChild(fd);
          });
          return;
        }
        books = books.filter(function (x) { return x.folder === curFolder; });
      }
      var box = $('list');
      box.innerHTML = '';
      rows = {};
      if (!books.length) {
        /* v138 comune: frase pagina vuota Preferiti */ box.innerHTML = (curPage === 'Preferiti') ? '<div class="empty"><b>Nessun preferito.</b><br>Tocca la \u2606 su un file in In lettura o in una Raccolta.</div>' : (curPage === undefined || curPage === 'In lettura') ? '<div class="empty"><b>Nessun file in lettura/ascolto.</b><br>Aggiungi file da Lista letture e audio o da una Raccolta.</div>' : (curPage === 'Lista testi') ? '<div class="empty"><b>Nessun file in lista.</b><br>Tocca <b>+Aggiungi</b> per caricare un file dal tuo smartphone o tocca <b>Articolo</b> per caricare dal web inserendo un link o copiando il testo.<br><br>Prima di cominciare puoi consultare la Guida step to step che trovi nel menu con i 3 puntini in alto.</div>' : '<div class="empty"><b>Nessun libro ancora.</b><br>Tocca <b>+ Aggiungi</b> per caricare un PDF, EPUB, Word o TXT dall\'app File del tuo iPhone.</div>';
        if (selMode) selExit(false);
        return;
      }
      /* v137 comune: finestra Rinomina unica (campo a più righe che scorre) */
      function renameWin(cur, onOk) {
        var ov = document.createElement('div'); ov.id = 'rcov';
        var bx = document.createElement('div'); bx.id = 'rcbox';
        var h = document.createElement('h3'); h.textContent = 'RINOMINA';
        var inp = document.createElement('textarea'); inp.rows = 3; inp.value = cur;
        var ft = document.createElement('div'); ft.className = 'rcfoot';
        function close() { if (ov.parentNode) ov.parentNode.removeChild(ov); }
        function go() {
          var name = inp.value.replace(/\s*[\r\n]+\s*/g, ' ').trim();
          if (!name) { inp.focus(); return; }
          close();
          onOk(name);
        }
        function btn(text, fn) {
          var x = document.createElement('button'); x.textContent = text;
          x.className = 'lnk'; x.onclick = fn; ft.appendChild(x);
        }
        btn('Annulla', close);
        btn('OK', go);
        inp.onkeydown = function (e) { if (e.keyCode === 13) { e.preventDefault(); go(); } };
        bx.appendChild(h); bx.appendChild(inp); bx.appendChild(ft);
        ov.appendChild(bx); document.body.appendChild(ov);
        inp.focus();
      }
      function renameBook(b) {
        renameWin(b.title, function (name) {
          if (name === b.title) return;
          dbGet('books', b.id).then(function (x) {
            if (!x) return;
            x.title = name;
            return dbPut('books', x);
          }).then(renderList);
        });
      }
      function openRaccolta(b, direct) {
        var ov = null;
        function closeW() { if (ov && ov.parentNode) ov.parentNode.removeChild(ov); ov = null; }
        function openW(title, items) {
          closeW();
          ov = document.createElement('div'); ov.id = 'rcov';
          var bx = document.createElement('div'); bx.id = 'rcbox';
          var h = document.createElement('h3'); h.textContent = title; bx.appendChild(h);
          items.forEach(function (it) { bx.appendChild(it); });
          ov.appendChild(bx); document.body.appendChild(ov);
        }
        function btn(text, cls, fn) {
          var x = document.createElement('button'); x.textContent = text;
          if (cls) x.className = cls;
          x.onclick = fn; return x;
        }
        function foot(l, r) {
          var d = document.createElement('div'); d.className = 'rcfoot';
          if (l) d.appendChild(l); if (r) d.appendChild(r); return d;
        }
        function saveFolder(name) {
          dbGet('books', b.id).then(function (x) {
            if (!x) return;
            x.folder = name;
            return dbPut('books', x);
          }).then(function () { closeW(); renderList(); });
        }
        function showHere(cur, names) {
          var row = document.createElement('div'); row.className = 'rcrow';
          var t = document.createElement('span'); t.textContent = '\uD83D\uDCDA ' + cur;
          row.appendChild(t);
          row.appendChild(btn('Sposta', 'lnk', function () { showList(names, cur); }));
          openW('Raccolte', [row, foot(btn('Annulla', 'lnk', closeW), null)]);
        }
        function showConfirm(n, names) {
          var row = document.createElement('div'); row.className = 'rcrow';
          var t = document.createElement('span'); t.textContent = '\uD83D\uDCDA ' + n;
          t.style.padding = '8px 0';
          row.appendChild(t);
          openW('Vuoi inserire qui il tuo libro?', [row, foot(
            btn('Annulla', 'lnk', function () { showList(names, null); }),
            btn('OK', 'lnk', function () { saveFolder(n); }))]);
        }
        function showList(names, cur) {
          var items = [];
          names.forEach(function (n) {
            if (n === cur) return;
            items.push(btn('\uD83D\uDCDA ' + n, '', function () {
              if (cur) saveFolder(n); else showConfirm(n, names);
            }));
          });
          items.push(foot(
            btn('Annulla', 'lnk', function () { if (cur && !direct) showHere(cur, names); else closeW(); }),
            btn('+ Crea', 'lnk', function () { showCreate(names, cur); })));
          openW(cur ? 'Sposta in...' : 'Raccolte', items);
        }
        function showCreate(names, cur) {
          var inp = document.createElement('input');
          inp.type = 'text'; inp.placeholder = 'Nome della cartella'; inp.maxLength = 40;
          var ok = btn('OK', 'lnk', function () {
            var name = inp.value.trim();
            if (!name) { inp.focus(); return; }
            dbGet('books', b.id).then(function (x) {
              if (!x) return;
              x.folder = name;
              return dbPut('books', x);
            }).then(function () { closeW(); renderList(); });
          });
          var no = btn('Annulla', 'lnk', function () {
            if (names && names.length) showList(names, cur); else closeW();
          });
          openW('CREA CARTELLA', [inp, foot(no, ok)]);
          inp.focus();
        }
        dbAll('books').then(function (all) {
          var names = [];
          all.forEach(function (x) { if (x.folder && names.indexOf(x.folder) < 0) names.push(x.folder); });
          names.sort(function (p, q) { return String(p).localeCompare(String(q), 'it', { numeric: true, sensitivity: 'base' }); }); /* v187 comune */
          var me = all.filter(function (x) { return x.id === b.id; })[0];
          var cur = (me && me.folder) ? me.folder : null;
          if (cur) { if (direct) showList(names, cur); else showHere(cur, names); } else if (names.length) showList(names, null); else showCreate(names, null);
        });
      }
      books.forEach(function (b) {
        var pct = b.total ? Math.round(100 * b.pos / b.total) : 0;
        var d = document.createElement('div');
        d.className = 'book';
        var t = document.createElement('div');
        t.className = 't';
        var bt = document.createElement('b'); bt.textContent = b.title;
        var sm = document.createElement('small'); sm.textContent = (b.kind === 'mp3' ? '\uD83C\uDFB5 Audio MP3' : pct + '% letto') + (b.folder ? ' \u00B7 \uD83D\uDCDA ' + b.folder : '');
        var bar = document.createElement('div'); bar.className = 'bar';
        bar.innerHTML = '<i style="width:' + pct + '%"></i>';
        t.appendChild(bt); t.appendChild(sm); t.appendChild(bar);
        var act = document.createElement('div'); act.className = 'act';
        var fav = document.createElement('button'); fav.className = 'fav'; fav.textContent = '\u2606'; fav.setAttribute('aria-label', 'Preferito');
        if (b.fav) { fav.textContent = '\u2605'; fav.className = 'fav on'; } /* v135 comune */
        fav.onclick = function (e) { e.stopPropagation(); var om = document.getElementById('bkmenu'); if (om) om.parentNode.removeChild(om); setFav(b, !b.fav); };
        var mnu = document.createElement('button'); mnu.className = 'mnu'; mnu.textContent = '\u22EE'; mnu.setAttribute('aria-label', 'Menu');
        if (curPage !== 'Lista testi') act.appendChild(fav); /* v135 comune */
        act.appendChild(mnu);
        var w = document.createElement('div'); w.className = 'bw'; w.appendChild(t); w.appendChild(act);
        var chk = document.createElement('span'); chk.className = 'chkc';
        if (b.cover) { var cvi = document.createElement('img'); cvi.className = 'cv'; cvi.src = b.cover; cvi.alt = ''; d.appendChild(cvi); } /* v142 comune */
        d.appendChild(w); d.appendChild(chk);
        rows[String(b.id)] = { id: b.id, title: b.title, d: d, c: chk };
        mnu.onclick = function (e) {
          e.stopPropagation();
          var old = document.getElementById('bkmenu');
          if (old) { old.parentNode.removeChild(old); if (old._for === mnu) return; }
          var m = document.createElement('div'); m.id = 'bkmenu'; m._for = mnu;
          var i1 = document.createElement('button'); i1.textContent = '\uD83D\uDDD1 Sposta nel cestino';
          var i2 = document.createElement('button'); i2.textContent = '\uD83D\uDCDA Raccolta';
          if (curPage === 'Raccolte' || curPage === 'Lista testi' || curPage === 'In lettura' || curPage === 'Preferiti') {
            var addRc = function (label, fn) {
              var x = document.createElement('button'); x.textContent = label;
              x.onclick = function () { closeM(); fn(); };
              m.appendChild(x);
            };
            if (curPage === 'Preferiti' && b.reading !== true) addRc('Leggi', function () { openBook(b.id); }); /* v135 comune */
            if ((curPage === 'Raccolte' || curPage === 'Lista testi') && b.reading !== true) addRc('Metti in lettura', function () { b.reading = true; dbPut('books', b).then(renderList); });
            if (curPage === 'Preferiti' && !b.folder) addRc('Aggiungi ad una raccolta', function () { openRaccolta(b, true); });
            if (curPage !== 'Lista testi') addRc(b.fav ? 'Togli dai preferiti' : 'Aggiungi ai preferiti', function () { setFav(b, !b.fav); });
            if (curPage === 'Raccolte') addRc('Togli dalla raccolta', function () { delete b.folder; dbPut('books', b).then(renderList); });
            if (curPage === 'Raccolte' || (curPage !== 'Preferiti' && !b.folder)) addRc(curPage === 'Raccolte' ? 'Sposta' : 'Inserisci in una raccolta', function () { openRaccolta(b, true); });
            if (curPage === 'In lettura') addRc('Togli dalla lettura', function () { delete b.reading; dbPut('books', b).then(renderList); });
            addRc('Rinomina', function () { renameBook(b); });
            addRc('Elimina', function () {
              if (confirm('Eliminare "' + b.title + '" per sempre?')) {
                Promise.all([dbDel('books', b.id), dbDel('texts', b.id)]).then(renderList);
              }
            });
            addRc('Annulla', function () {});
          } else { m.appendChild(i1); m.appendChild(i2); }
          document.body.appendChild(m);
          var r = mnu.getBoundingClientRect();
          m.style.right = (window.innerWidth - r.right) + 'px';
          m.style.top = (r.bottom + 4) + 'px';
          if (r.bottom + 4 + m.offsetHeight > window.innerHeight) m.style.top = Math.max(4, r.top - 4 - m.offsetHeight) + 'px';
          function closeM() {
            if (m.parentNode) m.parentNode.removeChild(m);
            document.removeEventListener('click', closeM);
          }
          document.addEventListener('click', closeM);
          i1.onclick = function () {
            closeM();
            if (confirm('Eliminare "' + b.title + '" per sempre?')) {
              Promise.all([dbDel('books', b.id), dbDel('texts', b.id)]).then(renderList);
            }
          };
          i2.onclick = function () { closeM(); openRaccolta(b); };
        };
        d.onclick = function (e) {
          if (longFired) { longFired = false; return; }
          if (selMode) { selToggle(String(b.id)); return; }
          if (t.contains(e.target)) { if (curPage === 'Raccolte') bookWin(b); else if (curPage === 'Lista testi') listWin(b); else if (curPage === 'Preferiti' && b.reading === true) blockWin(); else openBook(b.id); }
        };
        // pressione lunga: entra nella selezione
        var timer = null, x0 = 0, y0 = 0;
        function stopT() { if (timer) { clearTimeout(timer); timer = null; } }
        d.addEventListener('pointerdown', function (e) {
          longFired = false;
          if (selMode || act.contains(e.target)) return;
          x0 = e.clientX; y0 = e.clientY; stopT();
          timer = setTimeout(function () { timer = null; longFired = true; selEnter(String(b.id)); }, 450);
        });
        d.addEventListener('pointermove', function (e) {
          if (timer && (Math.abs(e.clientX - x0) > 10 || Math.abs(e.clientY - y0) > 10)) stopT();
        });
        d.addEventListener('pointerup', stopT);
        d.addEventListener('pointercancel', stopT);
        d.addEventListener('contextmenu', function (e) { e.preventDefault(); });
        box.appendChild(d);
      });
      // se sparisce un documento mentre si seleziona, lo si toglie dalla selezione
      for (var k in sel) if (!rows[k]) delete sel[k];
      updateSel();
    });
  }

  $('add').onclick = function () { $('file').click(); };
  $('file').onchange = function () {
    var files = Array.prototype.slice.call(this.files);
    var input = this;
    if (!files.length) return;
    var chain = Promise.resolve();
    files.forEach(function (f) {
      chain = chain.then(function () {
        return importFile(f).catch(function (e) { alert(f.name + ':\n' + e.message); });
      });
    });
    chain.then(function () { setStatus(''); input.value = ''; renderList(); });
  };

  // ---------- Pannello "Aggiungi articolo" ----------
  function artMsg(t, bad) { var m = $('art-msg'); m.textContent = t || ''; m.style.color = bad ? '#e5534b' : 'var(--mut)'; }
  function artDone() {
    $('art-url').value = ''; $('art-text').value = ''; $('art-title').value = '';
    artMsg('');
    closeSheets();
    renderList();
  }
  $('addart').onclick = function () { artMsg(''); openSheet('sheet-art'); };
  $('art-go').onclick = function () {
    var btn = this, url = $('art-url').value;
    if (!url.trim()) { artMsg('Incolla prima l\'indirizzo dell\'articolo.', true); return; }
    btn.disabled = true; artMsg('Scarico l\'articolo…');
    fetchArticle(url).then(function (a) {
      if (a.chars < 50) throw new Error('Non trovo il testo dell\'articolo: il sito potrebbe bloccare il download o essere a pagamento. Copia il testo e incollalo qui sotto.');
      if (a.chars < 400 && !confirm('Ho trovato poco testo (' + a.chars + ' caratteri): forse l\'articolo è a pagamento o il sito lo carica in un secondo momento. Lo aggiungo lo stesso?')) {
        artMsg('Non aggiunto. Prova a copiare il testo e incollarlo qui sotto.', true); return;
      }
      return saveTextBook(a.title, a.text, url).then(artDone);
    }).catch(function (e) { artMsg(e.message, true); }).then(function () { btn.disabled = false; });
  };
  $('art-add').onclick = function () {
    var txt = $('art-text').value, ttl = $('art-title').value.trim();
    if (txt.trim().length < 20) { artMsg('Incolla il testo dell\'articolo nel riquadro.', true); return; }
    if (!ttl) ttl = txt.trim().split(/\n/)[0].slice(0, 70);
    saveTextBook(ttl, ttl + '.\n\n' + txt, '').then(artDone).catch(function (e) { artMsg(e.message, true); });
  };

  // ---------- Condividi verso Lettore (Android) ----------
  function readShare() {
    var q = location.search;
    if (!q || q.length < 2) return null;
    var p = {}, parts = q.slice(1).split('&'), i, kv;
    for (i = 0; i < parts.length; i++) {
      kv = parts[i].split('=');
      try { p[kv[0]] = decodeURIComponent((kv[1] || '').replace(/\+/g, ' ')); } catch (e) {}
    }
    if (!p.url && !p.text && !p.title) return null;
    var m = /https?:\/\/[^\s<>"']+/i.exec((p.url || '') + ' ' + (p.text || '') + ' ' + (p.title || ''));
    return { link: m ? m[0].replace(/[).,;]+$/, '') : '', text: p.text || '', title: p.title || '' };
  }

  /* v186 solo Android: prende i file condivisi dal cassetto temporaneo "cond-tmp" e li importa come con +Aggiungi */
  function condTake() {
    try { history.replaceState(null, '', location.pathname); } catch (e) {}
    try { localStorage.removeItem('lettore-open'); } catch (e) {}
    if (!window.caches) return;
    caches.open('cond-tmp').then(function (c) {
      return c.keys().then(function (ks) {
        var chain = Promise.resolve(), n = 0;
        ks.forEach(function (rq) {
          chain = chain.then(function () {
            return c.match(rq).then(function (r) {
              if (!r) return;
              var nm = '';
              try { nm = decodeURIComponent(r.headers.get('X-Name') || ''); } catch (e) {}
              return r.blob().then(function (b) {
                n++;
                return importFile(new File([b], nm || 'Senza titolo', { type: b.type })).catch(function (e) { alert(nm + ':\n' + e.message); });
              });
            });
          });
        });
        return chain.then(function () { return caches.delete('cond-tmp'); }).then(function () {
          setStatus(''); renderList();
          try { goPage('Lista testi'); } catch (e) {}
          logEv('v186 Android: file condivisi ricevuti: ' + n);
        });
      });
    }).catch(function (e) { try { logEv('v186 condivisione: errore ' + e.message); } catch (x) {} });
  }

  // ---------- Lettore ----------
  var book = null, sents = [], cur = 0, playing = false, gen = 0;
  var pageStart = -1, spans = [], curEl = null;
  var voices = [], voice = null;
  var marks = [], mkind = 'sez';
  var sleepTimer = null, wake = null;
  var cfg = { voiceURI: '', rate: 1, pitch: 1, symbols: true, lockText: false, theme: 'dark', fs: 19, pauseMs: 400 };
  try { var sv = JSON.parse(localStorage.getItem('lettore-cfg')); if (sv) for (var k in sv) cfg[k] = sv[k]; } catch (e) {}
  function saveCfg() { try { localStorage.setItem('lettore-cfg', JSON.stringify(cfg)); } catch (e) {} }

  /* v81 lettore MP3 */
  var mp3Au = null, mp3Book = null, mp3Url = null, mp3Last = 0, mp3Drag = false;
  function mp3Fmt(s) { s = Math.max(0, Math.floor(Number(s) || 0)); var m = Math.floor(s / 60), x = s % 60; return m + ':' + (x < 10 ? '0' : '') + x; }
  function mp3Dur() { return (mp3Au && isFinite(mp3Au.duration)) ? mp3Au.duration : 0; }
  function mp3Save() {
    if (!mp3Book || !mp3Au) return;
    mp3Book.pos = mp3Au.currentTime || 0;
    if (mp3Dur()) mp3Book.total = mp3Dur();
    dbPut('books', mp3Book);
  }
  function mp3Ui() {
    if (!mp3Au) return;
    $('mp3-time').textContent = mp3Fmt(mp3Au.currentTime) + ' / ' + mp3Fmt(mp3Dur());
    if (!mp3Drag) { $('mp3-seek').max = Math.floor(mp3Dur()); $('mp3-seek').value = Math.floor(mp3Au.currentTime); }
    $('mp3-play').textContent = mp3Au.paused ? '\u25B6 Play' : '\u23F8 Pausa';
  }
  function mp3Close() {
    if (!mp3Au) return;
    var a = mp3Au;
    mp3Save();
    try { a.pause(); } catch (e) {}
    mp3Au = null; mp3Book = null;
    mediaButtons(); /* v84 */
    if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } catch (e) {} }
    try { a.removeAttribute('src'); a.load(); } catch (e) {}
    if (mp3Url) { URL.revokeObjectURL(mp3Url); mp3Url = null; }
    bannerOff(); /* v178 */
    if (!IS_ANDROID) { try { a.remove(); } catch (e) {} try { a.src = ''; a.removeAttribute('src'); a.srcObject = null; a.load(); } catch (e) {} a = null; logEv('v180 iPhone: riproduttore MP3 smontato'); } /* v180 */
  }
  function openMp3(b, t) {
    if (!t || !t.blob) { alert('Audio non trovato.'); return; }
    mp3Close();
    if (playing) pause(); /* v84 */
    mp3Book = b;
    mp3Url = URL.createObjectURL(t.blob);
    var a;
    if (IS_ANDROID) { a = new Audio(mp3Url); } else { a = document.createElement('audio'); a.setAttribute('playsinline', ''); a.src = mp3Url; document.body.appendChild(a); logEv('v182 iPhone: riproduttore MP3 nella pagina'); } /* v182 */
    a.preload = 'metadata';
    mp3Au = a;
    mp3ApplyRate(); /* v82 */
    a.addEventListener('loadedmetadata', function () {
      mp3ApplyRate(); /* v82 */
      if (b.pos > 0 && b.pos < a.duration - 1) { try { a.currentTime = b.pos; } catch (e) {} }
      mp3Ui();
    });
    a.addEventListener('timeupdate', function () { mp3Ui(); var n = Date.now(); if (n - mp3Last > 5000) { mp3Last = n; mp3Save(); } });
    a.addEventListener('play', function () { mp3ApplyRate(); mp3Ui(); mp3State(); }); /* v82 */
    a.addEventListener('pause', function () { mp3Ui(); mp3Save(); mp3State(); });
    a.addEventListener('ended', function () { mp3Ui(); mp3Save(); });
    $('mp3-title').textContent = b.title;
    mp3Ui();
    openSheet('sheet-mp3');
    mediaButtons(); /* v84 */
    if ('mediaSession' in navigator && window.MediaMetadata) { try { navigator.mediaSession.metadata = new MediaMetadata({ title: b.title, artist: 'DEMOreader' }); } catch (e) {} }
    mp3State();
  }
  function mp3State() {
    if (!mp3Au || !('mediaSession' in navigator)) return;
    try { navigator.mediaSession.playbackState = mp3Au.paused ? 'paused' : 'playing'; } catch (e) {}
  }
  $('mp3-play').onclick = function () {
    if (!mp3Au) return;
    if (mp3Au.paused) { var p = mp3Au.play(); if (p && p.catch) p.catch(function () {}); } else mp3Au.pause();
  };
  $('mp3-back').onclick = function () { if (mp3Au) mp3Au.currentTime = Math.max(0, mp3Au.currentTime - 15); };
  $('mp3-fwd').onclick = function () { if (mp3Au) mp3Au.currentTime = Math.min(mp3Dur() || 1e9, mp3Au.currentTime + 15); };
  $('mp3-seek').oninput = function () { mp3Drag = true; $('mp3-time').textContent = mp3Fmt(this.value) + ' / ' + mp3Fmt(mp3Dur()); };
  $('mp3-seek').onchange = function () { if (mp3Au) mp3Au.currentTime = Number(this.value); mp3Drag = false; mp3Save(); };
  /* v82 velocita MP3 */
  var mp3Rates = [0.5, 0.75, 1, 1.25, 1.5, 1.75, 2, 2.25, 2.5, 2.75, 3], mp3Rate = 1; /* v83 */
  try { var sr = parseFloat(localStorage.getItem('lettore-mp3-rate')); if (mp3Rates.indexOf(sr) >= 0) mp3Rate = sr; } catch (e) {}
  function mp3ApplyRate() {
    $('mp3-rate').textContent = '\u26A1 Velocit\u00E0 ' + mp3Rate.toFixed(2).replace('.', ',') + '\u00D7';
    if (!mp3Au) return;
    try { mp3Au.defaultPlaybackRate = mp3Rate; mp3Au.playbackRate = mp3Rate; mp3Au.preservesPitch = true; mp3Au.webkitPreservesPitch = true; } catch (e) {}
  }
  $('mp3-rate').onclick = function () { /* v83 */
    var g = $('mp3-rategrid');
    g.innerHTML = '';
    mp3Rates.forEach(function (v) {
      var b = document.createElement('button');
      b.textContent = v.toFixed(2).replace('.', ',') + '\u00D7';
      b.style.padding = '12px 0';
      if (v === mp3Rate) { b.style.border = '3px solid var(--acc)'; b.style.fontWeight = '700'; }
      b.onclick = function () {
        mp3Rate = v;
        try { localStorage.setItem('lettore-mp3-rate', String(mp3Rate)); } catch (e) {}
        mp3ApplyRate();
        $('mp3-ratebg').style.display = 'none';
      };
      g.appendChild(b);
    });
    $('mp3-ratebg').style.display = 'flex';
  };
  $('mp3-ratex').onclick = function () { $('mp3-ratebg').style.display = 'none'; };
  $('mp3-ratebg').onclick = function (e) { if (e.target === this) this.style.display = 'none'; };
  $('mp3-close').onclick = function () { closeSheets(); };

  function openBook(id) {
    Promise.all([dbGet('books', id), dbGet('texts', id)]).then(function (r) {
      if (r[0] && r[0].kind === 'mp3') { openMp3(r[0], r[1]); return; } /* v81 */
      book = r[0];
      sents = splitSentences(r[1].text); markNoise(sents); markHeads(sents); markNotes(sents); window.__sents = sents;
      if (book.marks && book.marks.length) {
        marks = book.marks.filter(function (m) { return m.i < sents.length; });
        mkind = book.kind || 'sez';
      } else {
        marks = []; mkind = 'sez';
        for (var q = 0, z = 1; q < sents.length; q += 40, z++) marks.push({ n: 'Sezione ' + z, p: z, i: q });
      }
      cur = Math.min(book.pos || 0, Math.max(0, sents.length - 1));
      $('rtitle').textContent = book.title;
      $('pos').max = Math.max(0, sents.length - 1);
      pageStart = -1;
      window.__marks = marks;
      if (mkind === 'pdf') { var mi = 0; for (var kk = 0; kk < sents.length; kk++) { while (mi + 1 < marks.length && marks[mi + 1].i <= kk) mi++; sents[kk].pg = marks[mi] ? marks[mi].p : 0; } }
      try { localStorage.setItem('lettore-open', String(id)); } catch (e) {}
      showView('v-read');
      if (!histPushed) { try { history.pushState({ r: 1 }, ''); histPushed = true; } catch (e) {} }
      updatePlayBtn();
      show(cur, true);
      if (!crashed && voice && voice.piper && piperDone[voice.def.key]) piperEnsure(voice.def).catch(function () {});
    });
  }

  var pageEnd = 0, lastRender = 0;
  function buildSpans(from, to, into, joinLast) {
    var p = joinLast ? into.lastChild : null, arr = [];
    for (var i = from; i < to; i++) {
      if (!p || sents[i].br) {
        p = document.createElement('p');
        p.style.margin = '0 0 1em';
        into.appendChild(p);
      }
      var sp = document.createElement('span');
      sp.className = 's';
      sp.setAttribute('data-i', i);
      sp.textContent = sents[i].t + ' ';
      p.appendChild(sp);
      arr.push(sp);
    }
    return arr;
  }
  function renderPage(start) {
    pageStart = start;
    pageEnd = Math.min(sents.length, start + PAGE);
    var box = $('text');
    box.innerHTML = '';
    spans = buildSpans(start, pageEnd, box, false);
    box.scrollTop = 0;
    lastRender = Date.now();
  }
  // scorrendo, il testo si allunga da solo in alto e in basso: si può girare tutto il documento
  $('text').addEventListener('scroll', function () {
    if (!sents.length || Date.now() - lastRender < 500) return;
    var box = this;
    if (pageEnd < sents.length && box.scrollTop + box.clientHeight > box.scrollHeight - 900) {
      var to = Math.min(sents.length, pageEnd + PAGE);
      var add = buildSpans(pageEnd, to, box, !sents[pageEnd].br);
      spans = spans.concat(add); pageEnd = to;
    } else if (pageStart > 0 && box.scrollTop < 700) {
      var from = Math.max(0, pageStart - PAGE), h0 = box.scrollHeight, t0 = box.scrollTop;
      var tmp = document.createElement('div');
      var add2 = buildSpans(from, pageStart, tmp, false);
      var fr = document.createDocumentFragment();
      while (tmp.firstChild) fr.appendChild(tmp.firstChild);
      box.insertBefore(fr, box.firstChild);
      spans = add2.concat(spans); pageStart = from;
      box.scrollTop = t0 + (box.scrollHeight - h0);
    }
  });

  function markAt(i) {
    var lo = 0, hi = marks.length - 1, r = -1;
    while (lo <= hi) {
      var m = (lo + hi) >> 1;
      if (marks[m].i <= i) { r = m; lo = m + 1; } else hi = m - 1;
    }
    return r;
  }

  function show(i, instant) {
    cur = i;
    if (pageStart < 0 || i < pageStart || i >= pageEnd) { renderPage(Math.floor(i / PAGE) * PAGE); instant = true; }
    if (curEl) curEl.classList.remove('cur');
    var el = spans[i - pageStart];
    curEl = el || null;
    if (el) {
      el.classList.add('cur');
      el.scrollIntoView({ block: 'center', behavior: instant ? 'auto' : 'smooth' });
    }
    $('pos').value = i;
    var pct = sents.length ? Math.round(100 * i / sents.length) : 0;
    var mk = markAt(i), where = '';
    if (mk >= 0) {
      where = marks[mk].n;
      if (mkind === 'pdf') where += ' di ' + marks[marks.length - 1].p;
      where += ' · ';
    }
    $('pg').textContent = where + pct + '%';
    if (book) {
      book.pos = i; book.total = sents.length; book.last = Date.now();
      var bk = book;
      dbGet('books', bk.id).then(function (ex) { if (ex) dbPut('books', bk); });
    }
  }

  $('text').addEventListener('click', function (e) {
    var t = e.target;
    if (t.classList && t.classList.contains('s')) {
      var i = parseInt(t.getAttribute('data-i'), 10);
      if (playing) speak(i); else show(i);
    }
  });

  // ---- Trasformazione del testo per la voce (solo per l'audio, lo schermo resta uguale) ----
  var SYM_IT = { '%': ' per cento ', '&': ' e ', '€': ' euro ', '$': ' dollari ', '£': ' sterline ',
    '@': ' chiocciola ', '#': ' cancelletto ', '+': ' più ', '=': ' uguale ', '<': ' minore di ',
    '>': ' maggiore di ', '/': ' barra ', '\\': ' barra rovesciata ', '*': ' asterisco ',
    '_': ' trattino basso ', '^': ' accento circonflesso ', '~': ' tilde ', '|': ' barra verticale ',
    '°': ' gradi ', '§': ' paragrafo ', '©': ' copyright ', '®': ' marchio registrato ',
    '™': ' marchio ', '×': ' per ', '÷': ' diviso ', '±': ' più o meno ', '≤': ' minore o uguale a ',
    '≥': ' maggiore o uguale a ', '≠': ' diverso da ', '∞': ' infinito ', '→': ' freccia ',
    '←': ' freccia ', '•': ' ', '⁄': ' su ' };
  var SYM_EN = { '%': ' percent ', '&': ' and ', '€': ' euro ', '$': ' dollars ', '£': ' pounds ',
    '@': ' at ', '#': ' hash ', '+': ' plus ', '=': ' equals ', '<': ' less than ',
    '>': ' greater than ', '/': ' slash ', '\\': ' backslash ', '*': ' asterisk ',
    '_': ' underscore ', '^': ' caret ', '~': ' tilde ', '|': ' bar ', '°': ' degrees ',
    '§': ' section ', '©': ' copyright ', '®': ' registered ', '™': ' trademark ', '×': ' times ',
    '÷': ' divided by ', '±': ' plus or minus ', '≤': ' less than or equal to ',
    '≥': ' greater than or equal to ', '≠': ' not equal to ', '∞': ' infinity ', '→': ' arrow ',
    '←': ' arrow ', '•': ' ', '⁄': ' over ' };
  var SYM_RE = /[%&€$£@#+=<>\/\\*_^~|°§©®™×÷±≤≥≠∞→←•⁄]/g;

  function noteDefer(i) {
    var s = sents[i], nx = sents[i + 1];
    if (!s || !s.nt || !nx) return false;
    if (/[.!?…][»”"')\]]*\s*$/.test(s.t)) return false;
    return /^\s*[«“"(]?\s*[a-zà-ÿ]/.test(nx.t);
  }
  function noteFmt(i) {
    var s = sents[i];
    if (!s || !s.nt) return [];
    return s.nt.map(function (n, k) { var N = s.nn ? s.nn[k] : ''; return 'Nota ' + N + ' a piè di pagina: ' + n + ' … Fine nota ' + N + '.'; });
  }
  function notesFor(i) {
    if (noteDefer(i)) return [];
    var r = [], j = i;
    while (j > 0 && noteDefer(j - 1)) j--;
    for (; j <= i; j++) r = r.concat(noteFmt(j));
    return r;
  }
  function docKey(s) { return (s || '').toLowerCase().replace(/[^a-zà-ÿ0-9]/g, ''); }
  function stripDocTitle(t) {
    var f = docKey((book.title || '').replace(/\s*\(\d+\)\s*$/, ''));
    if (f.length < 6) return t;
    var j = 0, k = 0, c;
    while (k < t.length && j < f.length) {
      c = t.charAt(k).toLowerCase();
      if (/[a-zà-ÿ0-9]/.test(c)) { if (c !== f.charAt(j)) return t; j++; }
      k++;
    }
    if (j < f.length) return t;
    return t.slice(k).replace(/^[\s.,;:\-–—]+/, '');
  }

  var IDX_RE = /^\d{1,4}\s+.{1,120}\s+pag\.\s*$/;
  var IDX_HEAD_RE = /^Indice\b.{0,120}\spag\.\s*$/;
  function isIdx(j) { return !!sents[j] && IDX_RE.test(sents[j].t); }
  var IDX_TITLE_RE = /^(indicegenerale|indice|sommario|contenuti|contents|tableofcontents)/;
  function idxTitle(j) {
    var s = sents[j];
    if (!s) return false;
    if (!IDX_TITLE_RE.test(s.t.toLowerCase().replace(/\s+/g, ''))) return false;
    var m = s.t.match(/\b\d{1,3}\b/g) || [];
    if (m.length < 3) return false;
    for (var q = 1; q < m.length; q++) if (+m[q] < +m[q - 1]) return false;
    return true;
  }
  function inIdx(i) {
    for (var k = i; k >= 0 && k > i - 40; k--) {
      if (idxTitle(k)) {
        for (var q = k + 1; q <= i; q++) {
          if (sents[q].br || !/\b\d{1,3}\b/.test(sents[q].t)) return false;
        }
        return true;
      }
    }
    return false;
  }
  /* v49: indice con titoli in una frase + serie di «numero pag.» */
  var IDX2_RUN_RE = /pag\.\s*$|^\d{1,4}\s*$/;
  function idxRunEnd(k) {
    var q = k + 1;
    while (sents[q] && !sents[q].br && q < k + 60 && IDX2_RUN_RE.test(sents[q].t.trim())) q++;
    return q - 1;
  }
  function inIdx2(i) {
    for (var k = i; k >= 0 && k > i - 60; k--) {
      if (sents[k].br && IDX_TITLE_RE.test(sents[k].t.toLowerCase().replace(/\s+/g, '')) && idxRunEnd(k) - k >= 5) {
        return i <= idxRunEnd(k);
      }
    }
    return false;
  }
  /* v55: testatina ripetuta (stessa apertura >=3 volte) muta dalla 3a comparsa */
  var _repS = null, _repN = -1, _repOcc = [], _repK = [], _repKey = [];
  function repBuild() {
    var seen = {}, i, t, re = /\S+/g, m, key, k;
    _repS = sents; _repN = sents.length; _repOcc = []; _repK = []; _repKey = [];
    for (i = 0; i < sents.length; i++) {
      t = sents[i].t || ''; re.lastIndex = 0; key = '';
      for (k = 0; k < 6 && key.length < 12 && (m = re.exec(t)); k++) key += docKey(m[0]);
      _repOcc[i] = 0;
      if (key.length < 12) continue;
      seen[key] = (seen[key] || 0) + 1;
      _repOcc[i] = seen[key]; _repK[i] = k; _repKey[i] = key;
    }
  }
  function repStrip(i, t) {
    if (_repS !== sents || _repN !== sents.length) repBuild();
    if (!(_repOcc[i] >= 3)) return t;
    if (i > 0 && sents[i].pg === sents[i - 1].pg) return t;   /* v72 */
    var re = /\S+/g, key = '', m, k, end = 0;
    for (k = 0; k < _repK[i] && (m = re.exec(t)); k++) { key += docKey(m[0]); end = re.lastIndex; }
    if (k < _repK[i] || key !== _repKey[i]) return t;
    return t.slice(end).replace(/^[\s.,;:\-–—]+/, '');
  }
  var _fzS = null, _fzN = -1, _fzEnd = 8;
  function frontEnd() {   /* v56: fine zona iniziale */
    if (_fzS === sents && _fzN === sents.length) return _fzEnd;
    var j, lim = Math.min(sents.length, 60), e = 8;
    for (j = 0; j < lim; j++) {
      if (isIdx(j) || inIdx(j) || inIdx2(j)) continue;
      if (/^\W*(prefazione|introduzione|premessa|presentazione|prologo)\b/i.test(sents[j].t.trim()) && !/\d\s*$/.test(sents[j].t)) { e = j; break; }
    }
    _fzS = sents; _fzN = sents.length; _fzEnd = e;
    return e;
  }
  var _coS = null, _coN = -1, _coM = [];
  var STRONG58 = /Direzione:|Herausgegeben|Edito da|©|Copyright|\bTel\.|ISBN|Edizione|Titolo originale|https?:|\bVia\s+[A-Z]|\b\d{5}\s+[A-Z][a-zà-ÿ]+|\bStr\./;
  var RIGHTS58 = /riservati tutti i diritti|[Dd]iritti riservati|Tutti i diritti/;
  function colo58(i) {   /* v58: blocco colophon a contesto */
    if (_coS !== sents || _coN !== sents.length) {
      var lim = frontEnd(), open = false, j, t, m, w, pc63 = {};
      for (j = 0; j < sents.length; j++) { t = sents[j].t; if (pc63[sents[j].pg] === undefined) pc63[sents[j].pg] = 0; if (STRONG58.test(t) || RIGHTS58.test(t)) pc63[sents[j].pg]++; }
      _coM = [];
      for (j = 0; j < lim; j++) {
        t = sents[j].t.trim(); _coM[j] = false;
        if (pc63[sents[j].pg] === 0) { open = false; continue; }  /* v63 */
        if (/^[“«"‘]/.test(t)) { open = false; continue; }
        if (RIGHTS58.test(t)) { _coM[j] = true; open = true; continue; }
        m = STRONG58.exec(t);
        if (m) {
          if (open) { w = (t.slice(0, m.index).match(/[A-Za-zÀ-ÿ]{2,}/g) || []).length; _coM[j] = (m.index === 0 || w < 2); }
          open = true; continue;
        }
        if (open && t.length > 120) { open = false; continue; }
        if (open && t.length <= 120) _coM[j] = true;
      }
      _coS = sents; _coN = sents.length;
    }
    return !!_coM[i];
  }
  var dzC = null; /* v159: dizionario di pronuncia tenuto in memoria */
  function dzApply(t) {
    if (!dzC) {
      dzC = { map: {}, re: null };
      try {
        var keys = [];
        JSON.parse(localStorage.getItem('lettoreDiz') || '[]').forEach(function (x) {
          if (x && x.w && x.r) { dzC.map['_' + x.w] = x.r; keys.push(x.w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')); }
        });
        keys.sort(function (a, b) { return b.length - a.length; });
        if (keys.length) dzC.re = new RegExp('(^|[^A-Za-zÀ-ÿ])(' + keys.join('|') + ')(?![A-Za-zÀ-ÿ])', 'gi');
      } catch (e) {}
    }
    if (!dzC.re) return t;
    return t.replace(dzC.re, function (m, a, w, pos, all) {
      var r = dzC.map['_' + w.toLowerCase()];
      if (r === undefined) return m;
      var fine = w.charAt(w.length - 1) === '.' && !all.slice(pos + m.length).trim();
      return a + r + (fine ? '.' : '');
    });
  }
  function spokenText(i) {
    var t = sents[i].x !== undefined ? sents[i].x : sents[i].t;
    if (sents[i].skip || PAGENUM_RE.test(t)) return '';
    if (false && isIdx(i) && (isIdx(i - 1) || isIdx(i + 1))) return '';  /* SPENTA v66 */
    if (false && IDX_HEAD_RE.test(sents[i].t.trim()) && isIdx(i + 1)) return '';  /* SPENTA v66 */
    if (false && inIdx(i)) return '';  /* SPENTA v66 */   /* v47 */
    if (false && inIdx2(i)) return '';  /* SPENTA v66 */  /* v49 */
    /* v57: taglia solo il pezzo copyright/editore/indirizzo */
    if (book && book.kind === 'pdf' && false && i < frontEnd() && colo58(i)) return '';  /* v58 */
    var cut57 = false;
    if (book && book.kind === 'pdf' && i < frontEnd()) {
      var m57 = /Direzione:|Copyright by|Edito da|Herausgegeben von|\bTel\.|ISBN|https?:|©|\bVia\s+[A-Z]|\b\d{5}\s+[A-Z][a-zà-ÿ]+|\bStr\./.exec(t);
      if (false && m57 && m57.index > 0) {  /* SPENTA v66 */ t = t.slice(0, m57.index).replace(/[\s,;:–-]+$/, ""); cut57 = true; }
    }
    /* v52: frontespizio PDF, solo prime frasi */
    if (book && book.kind === 'pdf' && i < frontEnd() && !cut57 && false && (sents[i].t.trim() === 'C.' || /©|copyright|ISBN|diritti riservati|https?:|www\.|Giordano Bruno|Via Molino|Sant.Elpidio|\bTel\b|\bFax\b/i.test(sents[i].t) || /\bVia\s+[A-Z]/.test(sents[i].t))) return '';  /* v56 */
    if (false && i === 0) t = t.replace(/\s*Edizioni\s+A\.?\s*$/i, '');
    t = t.replace(HEAD_IN, '');
    t = repStrip(i, t);  /* v55 */
    if (sents[i].br && book && book.kind === 'pdf') {
      /* v44: numero pagina tolto in readPdf */
      if (i !== 0) t = stripDocTitle(t);
    }
    if (sents[i].rm) t = t.replace(/\s*\(\d{1,3}\)/g, '');
    t = t.replace(/([a-zà-ÿ]) ?\d{1,4}(?=[a-zà-ÿ])/g, '$1');
    var nl = notesFor(i); if (nl.length) t += ' … ' + nl.join(' … ');;
    try { t = t.normalize('NFKC'); } catch (e) {}              // ligature (ﬁ, ﬂ) e simboli strani -> normali
    t = t.replace(/[­​-‍⁠﻿]/g, '');   // caratteri invisibili
    t = t.replace(/(?:>\s*){2,}|(?:<\s*){2,}/g, ' ');                   // v60: >> e << non letti (restano a schermo)
    t = t.replace(/([\-_=*~#•·.])\1{2,}/g, ', ');              // *** --- ... diventano una pausa
    t = t.replace(/(^|[^A-Za-zÀ-ÿ])((?:[A-ZÀ-ÖØ-Þ] ){3,}[A-ZÀ-ÖØ-Þ])(?![A-Za-zÀ-ÿ])/g, function (m, a, b) { return a + b.replace(/ /g, ''); });   // v65: lettere spaziate (4+) unite
    // PAROLE IN STAMPATELLO: in minuscolo, altrimenti la voce le sillaba lettera per lettera
    t = t.replace(/(^|[^A-Za-zÀ-ÿ])([A-ZÀ-ÖØ-Þ]{4,})(?![A-Za-zÀ-ÿ])/g, function (m, a, b) { return a + b.toLowerCase(); });
    t = t.replace(/[A-Za-zÀ-ÿ]+/g, function (m) { return (m.length > 1 && /[a-zà-ÿ]/.test(m) && /[A-ZÀ-ÖØ-Þ]/.test(m.slice(1))) ? m.toLowerCase() : m; });   // v71 test: parole miste (sOno, SOno)
    t = t.replace(/[A-Za-zÀ-ÿ]+/g, function (m) { return (m.length > 1 && m === m.toUpperCase() && m !== m.toLowerCase() && ['USA','UFO','ONU'].indexOf(m) < 0) ? m.toLowerCase() : m; });   // v74 test: parole tutte maiuscole in minuscolo per la voce
    t = dzApply(t);   /* v159 */
    if (cfg.symbols) {
      t = t.replace(/(\d)°(?=\s+[a-zà-ÿ])/g, '$1');
      var lang = (voice && voice.lang ? voice.lang : 'it').toLowerCase().substring(0, 2);
      var map = lang === 'it' ? SYM_IT : (lang === 'en' ? SYM_EN : null);
      if (map) t = t.replace(SYM_RE, function (c) { return map[c] || ' '; });
    }
    t = t.replace(/\s+/g, ' ').trim();
    var nxs = sents[i + 1];
    if (nxs && /[\p{L}\p{N}]$/u.test(t) && /^[«“"(]?[A-ZÀ-ÖØ-Þ]/.test(nxs.t.trim())) t += '.';
    t = t.replace(/([:;])\s+/g, '$1 … ');
    t = t.replace(/\s([«“])/g, ' … $1');
    t = t.replace(/([»”])(?=\s)/g, '$1 …');
    return /[\p{L}\p{N}]/u.test(t) ? t : '';   // frasi di soli simboli muti: saltate
  }

  window.__spoken = spokenText;

  // ---- Lettura fluida: la frase successiva è già in coda prima che finisca la corrente ----
  var finalIdx = -1, lastQ = -1, utts = [];

  var SIGN_RE = /^(?:Giorgio Bongiovanni(?:\s+Porto\b.*)?\s*$|[^,\d]{1,40},\s*\d{1,2}\s+\p{L}+\s+\d{4})/u;  /* v51b: pausa prima della firma */
  function isSign(n) {
    if (n < 1 || !sents[n] || !sents[n - 1]) return false;
    return SIGN_RE.test(sents[n].t.trim()) && sents[n].t.length <= 90 && !SIGN_RE.test(sents[n - 1].t.trim());
  }
  function enqueue(i, g) {
    var txt = '';
    while (i < sents.length) { txt = spokenText(i); if (txt) break; i++; }
    if (i >= sents.length) return false;
    var idx = i;
    var parts = txt.split(/[\s,]*(?=Nota \d* ?a piè di pagina:)/);
    txt = parts.pop();
    parts.forEach(function (p) {
      if (!p) return;
      var q = new SpeechSynthesisUtterance(p);
      if (voice) { q.voice = voice; q.lang = voice.lang; } else { q.lang = 'it-IT'; }
      q.rate = cfg.rate; q.pitch = cfg.pitch;
      utts.push(q); window.speechSynthesis.speak(q);
    });
    var u = new SpeechSynthesisUtterance(txt);
    if (voice) { u.voice = voice; u.lang = voice.lang; } else { u.lang = 'it-IT'; }
    u.rate = cfg.rate; u.pitch = cfg.pitch;
    u.onstart = function () {
      if (g !== gen) return;
      lastSpeechAt = Date.now();
      show(idx);
      var nx = idx + 1;
      // a fine paragrafo non metto in coda la frase dopo: lascio una piccola pausa, come un lettore umano
      if (nx < sents.length && (sents[nx].br || isSign(nx)) && cfg.pauseMs > 0) return;
      if (!enqueue(nx, g)) finalIdx = idx;
    };
    u.onend = function () {
      if (g !== gen || !playing) return;
      if (idx === finalIdx) { pause(); return; }
      if (lastQ > idx) return;
      var nx = idx + 1;
      function go() { if (g === gen && playing && !enqueue(nx, g)) pause(); }
      if (nx < sents.length && (sents[nx].br || isSign(nx)) && cfg.pauseMs > 0) setTimeout(go, cfg.pauseMs); else go();
    };
    u.onerror = function (e) {
      if (g !== gen) return;
      if (e.error === 'interrupted' || e.error === 'canceled') return;
      setTimeout(function () { if (g === gen && playing) speak(idx + 1); }, 200);
    };
    lastQ = idx;
    utts.push(u); if (utts.length > 6) utts.shift();   // tiene le frasi "vive" in memoria
    window.speechSynthesis.speak(u);
    return true;
  }

  // ---------- Ascolto a schermo spento / in altre schede ----------
  var IS_ANDROID = /Android/i.test(navigator.userAgent);
  var lastSpeechAt = 0, lastBeat = Date.now(), hiddenAt = 0, bannerAct = false; /* v89 */
  setInterval(function () { lastBeat = Date.now(); }, 5000);
  var keepAu = null, awayTimer = null, awayStopped = false, AWAY_MIN = 20;
  // 1 secondo di silenzio vero, in loop: fa considerare l'app "in riproduzione" (notifica con i comandi, niente sospensione)
  function makeSilentUrl() {
    var rate = (IS_ANDROID ? 22050 : 8000), n = (IS_ANDROID ? rate * 10 : rate), /* v122 */ buf = new ArrayBuffer(44 + n), v = new DataView(buf), k;
    function w(o, str) { for (k = 0; k < str.length; k++) v.setUint8(o + k, str.charCodeAt(k)); }
    w(0, 'RIFF'); v.setUint32(4, 36 + n, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, rate, true); v.setUint32(28, rate, true); v.setUint16(32, 1, true); v.setUint16(34, 8, true);
    w(36, 'data'); v.setUint32(40, n, true);
    var u8 = new Uint8Array(buf); for (k = 44; k < 44 + n; k++) u8[k] = 128;
    return URL.createObjectURL(new Blob([buf], { type: 'audio/wav' }));
  }
  function startKeep() {
    if (/iPhone|iPad|iPod/i.test(navigator.userAgent)) return; /* v66b prova iOS */
    try {
      if (!keepAu) { keepAu = new Audio(makeSilentUrl()); keepAu.loop = true; }
      var pr = keepAu.play(); if (pr && pr.then) pr.then(function () { logEv('v121 silenzio-loop: play accettato' + (IS_ANDROID ? ' v122 hz=22050' : '')); }, function (e) { logEv('v121 silenzio-loop: rifiutato ' + (e && e.name)); }); setTimeout(function () { try { logEv('v121 silenzio-loop +500ms: paused=' + keepAu.paused + ' t=' + keepAu.currentTime.toFixed(1)); } catch (e2) {} }, 500); /* v121 log */
    } catch (e) {}
  }
  function stopKeep() { if (keepAu) { try { if (!keepAu.paused) logEv('v121 silenzio-loop: fermato'); keepAu.pause(); } catch (e) {} } }
  function setMeta() {
    if ('mediaSession' in navigator && window.MediaMetadata) {
      try { navigator.mediaSession.metadata = new MediaMetadata({ title: book ? book.title : 'Lettura', artist: 'DEMOreader' }); } catch (e) {}
    }
  }
  // controllo "ci sei ancora?": con lo schermo spento (o in un'altra scheda) la lettura si ferma dopo 20 minuti
  function clearAway() { if (awayTimer) { clearTimeout(awayTimer); awayTimer = null; } }
  function armAway() {
    clearAway();
    if (!playing || document.visibilityState !== 'hidden') return;
    awayTimer = setTimeout(function () {
      awayTimer = null;
      if (playing && document.visibilityState === 'hidden') { awayStopped = true; pause(); }
    }, AWAY_MIN * 60000);
  }

  function speak(i) {
    if (i < 0 || i >= sents.length) { pause(); return; }
    if (bannerGone) { bannerGone = false; mediaButtons(); } /* v179 */
    if (voice && voice.piper) { piperSpeak(i); return; }
    piperStop();
    playing = true;
    updatePlayBtn();
    show(i);
    var g = ++gen;
    finalIdx = -1; lastQ = -1;
    window.speechSynthesis.cancel();
    setTimeout(function () { if (g === gen) enqueue(i, g); }, 80);
    requestWake();
    startKeep(); setMeta();
  }

  function pause() {
    playing = false; gen++;
    try { localStorage.removeItem('lettore-playing'); } catch (e) {}
    window.speechSynthesis.cancel();
    piperStop(); stopKeep(); clearAway();
    updatePlayBtn();
    releaseWake();
  }

  /* v86: pausa morbida della voce neurale (audio e coda restano pronti) */
  var pHold = '';
  function holdKey() { return [book && book.id, cur, voice && voice.voiceURI, cfg.rate, cfg.pauseMs].join('|'); }
  function softPause() { bannerAct = true; /* v89 */
    if (!(playing && voice && voice.piper && pSink)) { if (playing) pause(); return; }
    playing = false; pHold = holdKey(); pSink.hold(); if (IS_ANDROID) stopKeep(); /* v120 */
    try { localStorage.removeItem('lettore-playing'); } catch (e) {}
    clearAway(); updatePlayBtn(); releaseWake();
  }
  function resumeOrSpeak() { bannerAct = true; /* v89 */
    if (!(pSink && pHold && pHold === holdKey())) { pHold = ''; speak(cur); return; }
    pHold = ''; playing = true; pSink.resume(); if (IS_ANDROID) startKeep(); /* v120 */
    try { localStorage.setItem('lettore-playing', String(Date.now())); } catch (e) {}
    logEv('ripresa dalla pausa'); updatePlayBtn(); requestWake();
  }

  var ICO_PLAY = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z"/></svg>';
  var ICO_PAUSE = '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M7 5h4v14H7zM13 5h4v14h-4z"/></svg>';
  function updatePlayBtn() {
    $('play').innerHTML = (playing ? ICO_PAUSE : ICO_PLAY) + '<span>' + (playing ? 'Pausa' : 'Leggi') + '</span>';
    if ('mediaSession' in navigator) { try { navigator.mediaSession.playbackState = playing ? 'playing' : 'paused'; } catch (e) {} } /* v109: in pausa il banner mostra Play */
  }

  $('play').onclick = function () { logEv('tasto app (playing=' + playing + ')'); if (playing) softPause(); else resumeOrSpeak(); };
  $('next').onclick = function () { var n = Math.min(sents.length - 1, cur + 1); if (playing) { while (n < sents.length - 1 && !spokenText(n)) n++; speak(n); } else show(n); };  /* v85 */
  $('prev').onclick = function () { var n = Math.max(0, cur - 1); if (playing) { while (n > 0 && !spokenText(n)) n--; speak(n); } else show(n); };  /* v85 */
  $('pos').onchange = function () { var n = parseInt(this.value, 10); if (playing) speak(n); else show(n, true); };
  // tasto indietro del telefono (Android): chiude i pannelli, poi torna alla libreria invece di uscire dall'app
  var histPushed = false;
  /* v178: uscita dal file, chiude il banner (voce e silenzio svuotati, titolo e stato azzerati) */
  var bannerGone = false; /* v179 */
  function bannerOff() {
    try { if (pAudio) { pAudio.onended = null; pAudio.pause(); pAudio.removeAttribute('src'); pAudio.load(); } } catch (e) {}
    try { if (keepAu) { keepAu.pause(); keepAu.removeAttribute('src'); keepAu.load(); keepAu = null; } } catch (e) {}
    if ('mediaSession' in navigator) { try { navigator.mediaSession.metadata = null; navigator.mediaSession.playbackState = 'none'; } catch (e) {} }
    logEv('v178 uscita dal file: banner chiuso');
    if (!IS_ANDROID) { /* v179 solo iPhone: smonta il banco e toglie i comandi */
      try { if (pAudio) { pAudio.remove(); pAudio = null; } } catch (e) {}
      ['play', 'pause', 'nexttrack', 'previoustrack', 'seekbackward', 'seekforward'].forEach(function (n) { setAct(n, null); });
      bannerGone = true;
      logEv('v179 iPhone: banco smontato, comandi tolti');
    }
  }
  function goBack() { try { localStorage.removeItem('lettore-open'); } catch (e) {} pause(); clearSleep(); closeSheets(); bannerOff(); showView('v-lib'); renderList(); } /* v178 */
  $('back').onclick = function () { if (histPushed) { history.back(); } else { goBack(); } };
  window.addEventListener('popstate', function () {
    if (selMode) { selExit(true); return; }
    selPushed = false;
    histPushed = false;
    if (!$('v-read').classList.contains('on')) return;
    if ($('sheet-pages').classList.contains('open') || $('sheet-set').classList.contains('open') || $('sheet-bm').classList.contains('open')) { /* v161 */
      closeSheets();
      try { history.pushState({ r: 1 }, ''); histPushed = true; } catch (e) {}
      return;
    }
    goBack();
  });

  // ---------- Pannelli che salgono dal basso ----------
  function closeSheets() {
    if ($('sheet-mp3').classList.contains('open')) mp3Close(); /* v81 */
    $('mp3-ratebg').style.display = 'none'; /* v83 */
    $('sheet-mp3').classList.remove('open');
    $('sheet-pages').classList.remove('open');
    $('sheet-set').classList.remove('open');
    $('sheet-art').classList.remove('open');
    $('sheet-gen').classList.remove('open'); /* v153 */
    $('sheet-dz').classList.remove('open'); /* v158 */
    $('sheet-bm').classList.remove('open'); /* v161 */
    $('sheet-guida').classList.remove('open'); /* v174 */
    Array.prototype.forEach.call(document.querySelectorAll('#sheet-guida details'), function (d) { d.removeAttribute('open'); }); /* v175 capitoli chiusi */
    $('bk').classList.remove('on');
  }
  function openSheet(id) {
    closeSheets();
    $(id).classList.add('open');
    $('bk').classList.add('on');
  }
  $('bk').onclick = closeSheets;
  $('gd-x').onclick = closeSheets; /* v174 */
  $('gear').onclick = function () { openSheet('sheet-set'); };
  // ---------- Dizionario di pronuncia (v158): usato dalla voce da v159 ----------
  (function () {
    var KEY = 'lettoreDiz';
    function nfc(s) { try { return s.normalize('NFC'); } catch (e) { return s; } }
    function load() {
      try { var a = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(a) ? a : []; } catch (e) { return []; }
    }
    function save(a) { try { localStorage.setItem(KEY, JSON.stringify(a)); } catch (e) {} dzC = null; /* v159 */ }
    function msg(t) { $('dz-msg').textContent = t; }
    function dzLabel(n) { $('dz-tog').textContent = 'Parole salvate (' + n + ')  ' + ($('dz-list').style.display === 'none' ? '\u25B8' : '\u25BE'); } /* v160 */
    function render() {
      var a = load().slice().sort(function (x, y) { return x.w.localeCompare(y.w); });
      var box = $('dz-list');
      dzLabel(a.length); /* v160 */
      box.innerHTML = '';
      if (!a.length) { box.textContent = 'Nessuna parola nel dizionario.'; return; }
      a.forEach(function (it) {
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:6px';
        var sp = document.createElement('span');
        sp.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis';
        sp.textContent = it.w + '  \u2192  ' + it.r;
        var bt = document.createElement('button');
        bt.textContent = 'Togli';
        bt.style.cssText = 'padding:8px 14px';
        bt.onclick = function () {
          save(load().filter(function (x) { return x.w !== it.w; }));
          msg('');
          render();
        };
        row.appendChild(sp);
        row.appendChild(bt);
        box.appendChild(row);
      });
    }
    $('dz-tog').onclick = function () { var s = $('dz-list').style; s.display = s.display === 'none' ? 'block' : 'none'; dzLabel(load().length); }; /* v160 */
    $('dzopen').onclick = function () { msg(''); $('dz-list').style.display = 'none'; render(); openSheet('sheet-dz'); };
    $('dz-x').onclick = closeSheets;
    $('dz-add').onclick = function () {
      var w = nfc($('dz-w').value.trim()).toLowerCase();
      var r = nfc($('dz-r').value.trim());
      if (!w || !r) { msg('Compila tutti e due i campi.'); return; }
      if (/\s/.test(w)) { msg('La parola deve essere una sola, senza spazi.'); return; }
      var a = load().filter(function (x) { return x.w !== w; });
      a.push({ w: w, r: r });
      save(a);
      $('dz-w').value = '';
      $('dz-r').value = '';
      msg('Aggiunta: ' + w);
      render();
    };
  })();

  // ---------- Torna all'inizio (v24) ----------
  $('totop').onclick = function () {
    if (!sents.length) return;
    if (playing) pause();
    show(0, true);
    $('text').scrollTop = 0;
  };

  // ---------- Segnalibri (v161): campo book.bm = [{i, t}] ----------
  (function () {
    function at(i) { return Math.max(0, Math.min(i, sents.length - 1)); } /* v162: frase esatta */
    function prev(i) { var s = sents[at(i)], t = ((s && s.t) || '').replace(/\s+/g, ' ').trim(); return t.length > 80 ? t.slice(0, 80) + '\u2026' : t; }
    function msg(t) { $('bm-msg').textContent = t; }
    function list() { return (book && Array.isArray(book.bm)) ? book.bm : []; }
    function render() {
      var box = $('bm-list'), a = list().slice().sort(function (x, y) { return x.i - y.i; });
      box.innerHTML = '';
      if (!a.length) { box.textContent = 'Nessun segnalibro in questo libro.'; return; }
      a.forEach(function (it) {
        var row = document.createElement('div');
        row.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:space-between;margin-bottom:6px';
        var sp = document.createElement('span');
        sp.style.cssText = 'flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;cursor:pointer';
        var pc = sents.length ? Math.round(100 * it.i / sents.length) : 0;
        sp.textContent = pc + '% \u00B7 ' + (prev(it.i) || it.t);
        sp.onclick = function () {
          var j = at(it.i);
          closeSheets();
          if (playing) speak(j); else show(j, true);
        };
        var bt = document.createElement('button');
        bt.textContent = 'Togli';
        bt.style.cssText = 'padding:8px 14px';
        bt.onclick = function () {
          book.bm = list().filter(function (x) { return x.i !== it.i; });
          dbPut('books', book);
          msg('');
          render();
        };
        row.appendChild(sp);
        row.appendChild(bt);
        box.appendChild(row);
      });
    }
    $('bmopen').onclick = function () { msg(''); render(); openSheet('sheet-bm'); };
    $('bm-x').onclick = closeSheets;
    $('bm-add').onclick = function () {
      if (!book || !sents.length) return;
      var a = list().slice();
      if (a.some(function (x) { return x.i === cur; })) { msg('Qui c\u2019\u00E8 gi\u00E0 un segnalibro.'); return; }
      a.push({ i: cur, t: prev(cur) });
      book.bm = a;
      dbPut('books', book);
      msg('Segnalibro aggiunto.');
      render();
    };
  })();

  // ---------- Pagine ----------
  function goMark(k) {
    closeSheets();
    var i = marks[k].i;
    if (playing) speak(i); else show(i, true);
  }
  $('pages').onclick = function () {
    if (!marks.length) return;
    var grid = $('pgrid');
    grid.innerHTML = '';
    $('ph').textContent = mkind === 'pdf' ? 'Pagine' : (mkind === 'epub' ? 'Capitoli' : 'Sezioni');
    $('gp').value = '';
    $('gp').placeholder = 'Numero (1-' + marks[marks.length - 1].p + ')';
    grid.className = mkind === 'epub' ? 'list' : '';
    var cm = markAt(cur);
    marks.forEach(function (m, k) {
      var b = document.createElement('button');
      b.textContent = mkind === 'epub' ? m.n : m.p;
      if (k === cm) b.className = 'on';
      b.onclick = function () { goMark(k); };
      grid.appendChild(b);
    });
    openSheet('sheet-pages');
    setTimeout(function () { var on = grid.querySelector('.on'); if (on) on.scrollIntoView({ block: 'center' }); }, 60);
  };
  function gotoNumber() {
    var n = parseInt($('gp').value, 10);
    if (!n || n < 1) return;
    var k = marks.length - 1;
    for (var j = 0; j < marks.length; j++) if (marks[j].p >= n) { k = j; break; }
    goMark(k);
  }
  $('gogo').onclick = gotoNumber;
  $('gp').onkeydown = function (e) { if (e.key === 'Enter') gotoNumber(); };

  // ---------- Sfondo e dimensione del testo ----------
  var THEMES = { dark: '#14161a', white: '#ffffff', gray: '#e3e3df', sepia: '#f4ecd8', celeste: '#dff0fb' }; /* v139 comune: tema Celeste */
  function applyTheme(t) {
    if (!THEMES[t]) t = 'dark';
    cfg.theme = t;
    document.documentElement.setAttribute('data-theme', t);
    $('tc').setAttribute('content', THEMES[t]);
    var sw = document.querySelectorAll('.sws .sw');
    for (var i = 0; i < sw.length; i++) sw[i].classList.toggle('on', sw[i].getAttribute('data-t') === t);
  }
  $('sws2').innerHTML = $('sws').innerHTML; /* v153 comune: stessi cerchietti nelle impostazioni generali */
  (function () {
    var sw = document.querySelectorAll('.sws .sw');
    for (var i = 0; i < sw.length; i++) sw[i].onclick = function () { applyTheme(this.getAttribute('data-t')); saveCfg(); };
    applyTheme(cfg.theme);
    // fascia scura sotto l'orologio dell'iPhone: con gli sfondi chiari l'orologio bianco resterebbe illeggibile
    var sb = document.createElement('div');
    sb.style.cssText = 'position:fixed;top:0;left:0;right:0;height:env(safe-area-inset-top);background:#14161a;z-index:30;pointer-events:none';
    document.body.appendChild(sb);
  })();
  function applyFs() { $('text').style.fontSize = cfg.fs + 'px'; $('fsv').textContent = cfg.fs + ' px'; $('fs').value = cfg.fs; }
  applyFs();
  $('fs').oninput = function () { cfg.fs = parseInt(this.value, 10); applyFs(); };
  $('fs').onchange = function () { saveCfg(); var el = spans[cur - pageStart]; if (el) el.scrollIntoView({ block: 'center' }); };

  // ---------- Stili di voce (Naturale, Calda, ...) ----------
  function syncChips() {
    var cs = document.querySelectorAll('#chips .chip');
    for (var i = 0; i < cs.length; i++) {
      var on = Math.abs(parseFloat(cs[i].getAttribute('data-r')) - cfg.rate) < 0.001 &&
               Math.abs(parseFloat(cs[i].getAttribute('data-p')) - cfg.pitch) < 0.001;
      cs[i].classList.toggle('on', on);
    }
  }
  (function () {
    var cs = document.querySelectorAll('#chips .chip');
    for (var i = 0; i < cs.length; i++) cs[i].onclick = function () {
      cfg.rate = parseFloat(this.getAttribute('data-r'));
      cfg.pitch = parseFloat(this.getAttribute('data-p'));
      $('rate').value = cfg.rate; $('rv').textContent = cfg.rate + '×';
      $('pitch').value = cfg.pitch; $('pv').textContent = cfg.pitch;
      saveCfg(); syncChips();
      if (playing) speak(cur);
    };
  })();

  // ---------- Voci neurali Piper (naturali, gratuite, funzionano offline) ----------
  var piperDefs = [], piperDone = {}, pState = null, pKey = '', pLoading = {}, pAudio = null, pSink = null;
  var toastT = null;

  function toast(msg, ms) {
    var t = $('toast');
    if (!t) {
      t = document.createElement('div'); t.id = 'toast';
      t.style.cssText = 'position:fixed;left:16px;right:16px;bottom:calc(170px + env(safe-area-inset-bottom));z-index:40;' +
        'background:var(--card);color:var(--txt);border:1px solid var(--bd);border-radius:12px;padding:12px 14px;' +
        'text-align:center;font-size:14px;box-shadow:0 6px 20px rgba(0,0,0,.3);display:none';
      document.body.appendChild(t);
    }
    clearTimeout(toastT);
    t.textContent = msg || '';
    t.style.display = msg ? 'block' : 'none';
    if (msg && ms) toastT = setTimeout(function () { t.style.display = 'none'; }, ms);
  }
  function mbText(n) { return n ? Math.round(n / 1e6) + ' MB' : ''; }
  function sleepMs(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }

  // audio grezzo -> file WAV (con una piccola pausa di silenzio in coda)
  function wavBlob(pcm, rate, padSec) {
    var pad = Math.round(rate * padSec), n = pcm.length + pad;
    var dv = new DataView(new ArrayBuffer(44 + n * 2)), o = 0;
    function w(t) { for (var i = 0; i < t.length; i++) dv.setUint8(o++, t.charCodeAt(i)); }
    w('RIFF'); dv.setUint32(o, 36 + n * 2, true); o += 4; w('WAVEfmt '); dv.setUint32(o, 16, true); o += 4;
    dv.setUint16(o, 1, true); o += 2; dv.setUint16(o, 1, true); o += 2; dv.setUint32(o, rate, true); o += 4;
    dv.setUint32(o, rate * 2, true); o += 4; dv.setUint16(o, 2, true); o += 2; dv.setUint16(o, 16, true); o += 2;
    w('data'); dv.setUint32(o, n * 2, true); o += 4;
    for (var i = 0; i < pcm.length; i++) {
      var x = Math.max(-1, Math.min(1, pcm[i]));
      dv.setInt16(o, x < 0 ? x * 32768 : x * 32767, true); o += 2;
    }
    return new Blob([dv.buffer], { type: 'audio/wav' });
  }

  function piperInit() {
    if (!window.PiperEngine) return;
    PiperEngine.listVoices().then(function (defs) {
      piperDefs = defs;
      PiperEngine.cleanup(defs);   // libera lo spazio delle voci pesanti scaricate in precedenza
      return Promise.all(defs.map(function (d) {
        return PiperEngine.isDownloaded(d).then(function (x) { piperDone[d.key] = x; });
      }));
    }).then(function () { buildVoiceList(); }).catch(function () {});
  }

  // scarica (se serve) e prepara la voce in memoria: la prima volta richiede qualche secondo
  function piperEnsure(def) {
    if (pState && pKey === def.key) return Promise.resolve(pState);
    if (pLoading[def.key]) return pLoading[def.key];
    toast('Preparo la voce… (qualche secondo la prima volta)'); phase('carico la voce');
    var p = PiperEngine.loadVoice(def, function (l, t, ph) {
      if (ph === 'init') toast('Preparo la voce…');
      else if (t) toast('Scarico la voce… ' + Math.min(100, Math.round(100 * l / t)) + '%');
    }).then(function (st) {
      pState = st; pKey = def.key; piperDone[def.key] = true; phase('voce caricata, prova a vuoto');
      var esp = (st.cfg.espeak && st.cfg.espeak.voice) || 'it';
      // un primo giro "a vuoto": la prima frase vera parte poi molto più in fretta
      return PiperEngine.phonemize(['Prova.'], esp).then(function (ids) {
        return ids[0] && ids[0].length ? PiperEngine.run(st, ids[0], 1) : 0;
      }).catch(function () {}).then(function () { toast(''); phase('voce pronta'); return st; });
    });
    pLoading[def.key] = p;
    p.then(function () { delete pLoading[def.key]; }, function () { delete pLoading[def.key]; toast(''); });
    return p;
  }

  // riproduttore: un elemento <audio> (come un lettore musicale) che continua anche a schermo bloccato
  var evlog = [], runCount = 0, crashed = false;
  // il telefono salva i dati con calma: scrivere di continuo li fa perdere se l'app si chiude di colpo, quindi scrivo ogni 4 secondi
  var phPend = null, phTimer = null, lastPend = null;
  function phFlush() {
    phTimer = null;
    try {
      if (phPend) localStorage.setItem('lettore-phase', JSON.stringify(phPend));
      if (lastPend) localStorage.setItem('lettore-last', JSON.stringify(lastPend));
    } catch (e) {}
  }
  function phase(t) { phPend = { t: t, at: Date.now() }; if (!phTimer) phTimer = setTimeout(phFlush, 4000); }
  function logEv(t) {
    var A = /Android/i.test(navigator.userAgent); if (A && /^v(116|118|119|121) /.test(t)) return; /* v125 */
    var d = new Date();
    evlog.push(('0' + d.getMinutes()).slice(-2) + ':' + ('0' + d.getSeconds()).slice(-2) + ' ' + t);
    if (evlog.length > (A ? 150 : 60)) evlog.shift(); /* v125 */
    try { showDiag(); } catch (e) {}
  }
  function makeSink(g) {
    if (!pAudio) {
      pAudio = document.createElement('audio');
      pAudio.setAttribute('playsinline', ''); pAudio.preload = 'auto';
      document.body.appendChild(pAudio);
    }
    var au = pAudio, q = [], curItem = null, buffered = 0, stopped = false, done = false, underruns = 0, waiting = false, held = false, pos = 0, chk = 0;
    var lastT = Date.now(), silURL = URL.createObjectURL(wavBlob(new Float32Array(/Android/i.test(navigator.userAgent) ? 220500 : 22050), 22050, 0)); /* v87 */ /* v102 Android 10 s */
    if (/Android/i.test(navigator.userAgent)) ['emptied', 'playing', 'waiting'].forEach(function (n) { au['on' + n] = function () { if (!stopped && g === gen) logEv('v116 audio: ' + n + ' ' + (au.src === silURL ? 'silenzio' : 'frase') + ' t=' + au.currentTime.toFixed(1)); }; }); /* v116 */
    ['pause', 'error', 'stalled'].forEach(function (n) {
      au['on' + n] = function () { if (!stopped && g === gen && !(n === 'pause' && (au.ended || held))) logEv('audio: ' + n + (n === 'error' && au.error ? ' ' + au.error.code : '') + (n === 'stalled' ? ' [v96 t=' + au.currentTime.toFixed(1) + ' dur=' + (isFinite(au.duration) ? au.duration.toFixed(1) : '?') + ' rs=' + au.readyState + ' frase=' + (curItem ? curItem.i : '-') + ' coda=' + q.length + ']' : '')); };
    });
    au.ontimeupdate = function () { lastT = Date.now(); };
    var logStalled = au.onstalled; /* v100 */
    au.onstalled = function () {
      logStalled();
      var ci = curItem;
      if (stopped || held || g !== gen || !ci || ci.v100 || au.currentTime >= 0.1 || au.readyState >= 2) return;
      ci.v100 = true; lastT = Date.now(); logEv('v100 stalled t=0: ricarico frase ' + ci.i);
      au.loop = false; au.src = ci.url;
      var r = au.play(); if (r && r.then) r.then(function () { logEv('v100 frase ' + ci.i + ': secondo play accettato'); }, function (e) { logEv('v100 frase ' + ci.i + ': secondo play rifiutato ' + e.name); });
    };
    // guardiano: se l'iPhone ferma l'audio senza avvisare, lo fa ripartire
    var wd = setInterval(function () {
      if (stopped) { clearInterval(wd); return; }
      if (held) { lastT = Date.now(); return; } /* v86 */
      if (g !== gen) return;
      if (curItem && au.paused && !au.ended) { logEv('riprendo audio'); var r = au.play(); if (r && r.catch) r.catch(function () {}); }
      if (!curItem && q.length && !waiting) { logEv('coda ferma: riparto'); next(); }
      if (curItem && Date.now() - lastT > 12000) {
        var i = curItem.i; lastT = Date.now(); logEv('audio fermo: ripartenza dalla frase ' + i);
        setTimeout(function () { logEv('v98 guardiano: speak(' + i + ') g=' + g + ' gen=' + gen + ' playing=' + playing + (g === gen && playing ? ' eseguito' : ' saltato')); if (g === gen && playing) speak(i); }, 0);
      }
    }, 2000);
    // suono muto partito dal tocco dell'utente: iOS permette poi di continuare da solo
    au.src = /Android/i.test(navigator.userAgent) ? silURL : URL.createObjectURL(wavBlob(new Float32Array(2205), 22050, 0)); au.loop = /Android/i.test(navigator.userAgent); /* v103 Android avvio 10 s */
    au.v98n = 0; var p0 = au.play(); if (p0 && p0.then) p0.then(function () { logEv('v98 suono muto avvio: play accettato'); }, function (e) { logEv('v98 suono muto avvio: rifiutato ' + e.name); });
    // se la voce non riesce a stare al passo, invece di fermarsi a ogni frase accumula un po' di audio e riparte
    function target() { return Math.min(6 + 4 * underruns, 20); }
    function park() { /* v115 Android */
      if (true /* v117: park spento */ || stopped || !held || curItem || !q.length) return;
      curItem = q.shift(); curItem.parked = true; pos = 0; au.loop = false; au.src = curItem.url; au.pause();
      logEv('v115 frase ' + curItem.i + ' pronta in pausa');
    }
    function maybeStart() {
      if (stopped || held || curItem || !q.length) return;
      if (waiting && !done && buffered < target()) return;
      if (waiting) { waiting = false; toast(''); }
      next();
    }
    function next() {
      if (held) return; /* v86 */
      if (stopped) return;
      if (!q.length) {
        curItem = null;
        if (done && g === gen) { pause(); return; }
        if (!done) { underruns++; waiting = true; toast('Accumulo un po’ di audio per una lettura più fluida…'); }
        return;
      }
      curItem = q.shift(); lastT = Date.now();
      au.loop = false; au.src = curItem.url;
      var pp = au.play(); if (!IS_ANDROID && !mp3Au && !au.v128 && pp && pp.then) { au.v128 = true; pp.then(function () { mediaButtons(); logEv('v128 tasti riconsegnati'); }, function () {}); } /* v128 iPhone */ if (chk > 0 || au.v98n < 3) { if (chk > 0) chk--; au.v98n++; var fi = curItem.i; if (pp && pp.then) pp.then(function () { logEv('v96 frase ' + fi + ': play accettato' + (/Android/i.test(navigator.userAgent) && window.v104t ? ' +' + (Date.now() - window.v104t) + 'ms hidden=' + document.hidden : '')); }, function (e) { logEv('v96 frase ' + fi + ': play rifiutato ' + e.name); }); }
      if (pp && pp.catch) pp.catch(function (e) { if (e.name !== 'AbortError') toast('Audio bloccato: tocca Leggi di nuovo', 4000); });
      if (g === gen) show(curItem.i);
    }
    au.onended = function () {
      if (stopped || !curItem) return;     // la fine del suono muto iniziale non conta
      URL.revokeObjectURL(curItem.url); buffered -= curItem.dur; curItem = null;
      next();
    };
    return {
      add: function (pcm, rate, i) {
        var pad = (sents[i + 1] && sents[i + 1].br && cfg.pauseMs > 0) ? 0.10 + cfg.pauseMs / 1000 : 0.10;
        var dur = pcm.length / rate + pad;
        q.push({ url: URL.createObjectURL(wavBlob(pcm, rate, pad)), dur: dur, i: i });
        buffered += dur; park();
        maybeStart();
      },
      ahead: function () { return buffered; },
      finish: function () {
        done = true;
        if (!curItem && !q.length) { if (g === gen) pause(); } else maybeStart();
      },
      hold: function () { if (!held) pos = curItem ? au.currentTime : 0; held = true; au.onloadedmetadata = null; park(); if (/Android/i.test(navigator.userAgent) && (curItem || au.src === silURL)) { au.pause(); logEv('v117 pausa semplice (' + (curItem ? 'frase' : 'silenzio') + ') a ' + pos.toFixed(1)); return; } au.loop = true; au.src = silURL; var s = au.play(); if (s && s.then) s.then(function () { logEv('silenzio avviato'); }, function (e) { logEv('silenzio rifiutato: ' + e.name); }); [0, 1000, 3000].forEach(function (ms) { setTimeout(function () { if (!stopped) logEv('v95 +' + (ms / 1000) + 's: held=' + held + ' au.paused=' + au.paused + ' punto=' + pos.toFixed(1)); }, ms); }); if (/Android/i.test(navigator.userAgent)) setTimeout(function () { if (false /* v115: v110 spento */ && held && !stopped && au.loop && au.src === silURL && !au.paused) { au.pause(); logEv('v110 pausa dopo silenzio'); if (/Android/i.test(navigator.userAgent)) try { var md = navigator.mediaSession.metadata; if (md) { navigator.mediaSession.metadata = new MediaMetadata({ title: md.title, artist: md.artist, album: md.album, artwork: md.artwork }); logEv('v111 metadata riscritta'); } else logEv('v111 metadata assente'); } catch (x) { logEv('v111 errore: ' + x.name); } } }, 1000); }, /* v95 un solo lettore */
      resume: function () {
        held = false; chk = 3; lastT = Date.now();
        if (curItem) { if (curItem.parked) { curItem.parked = false; if (g === gen) show(curItem.i); } var at = pos; au.loop = false; if (!(/Android/i.test(navigator.userAgent) && au.src === curItem.url)) au.src = curItem.url; var r = au.play(); if (r && r.then) r.then(function () { logEv('v97 ripresa: play accettato, frase da capo (pausa a ' + at.toFixed(1) + ')'); if (/Android/i.test(navigator.userAgent)) try { var md = navigator.mediaSession.metadata; if (md) { logEv('v118 metadata non riscritta'); } else logEv('v111 metadata assente'); } catch (x) { logEv('v111 errore: ' + x.name); } }, function (e) { logEv('ripresa fallita: ' + e.name); }); var ci = curItem; setTimeout(function () { if (stopped || held || curItem !== ci) return; var t0 = au.currentTime; logEv('v99 +3s ripresa: t=' + t0.toFixed(1) + ' rs=' + au.readyState + ' paused=' + au.paused); if (t0 < 0.1 && !au.ended) { logEv('v99 t=0: riassegno sorgente e rifaccio play'); au.loop = false; au.src = ci.url; var r2 = au.play(); if (r2 && r2.then) r2.then(function () { logEv('v99 secondo play accettato'); }, function (e) { logEv('v99 secondo play rifiutato: ' + e.name); }); } }, 3000); } /* v95 v99 */
        else if (done && !q.length) { if (g === gen) pause(); }
        else if (/Android/i.test(navigator.userAgent) && q.length) { waiting = false; toast(''); logEv('v117 resume: frase in coda, parto'); next(); }
        else if (/Android/i.test(navigator.userAgent) && au.src === silURL) { au.loop = true; var s2 = au.play(); logEv('v117 resume: frase non pronta, rifaccio play del silenzio'); if (s2 && s2.catch) s2.catch(function (e) { logEv('v117 silenzio rifiutato: ' + e.name); }); }
        else maybeStart();
      },
      stop: function (jump) {
        stopped = true; clearInterval(wd); au.onended = null; au.loop = false; au.onloadedmetadata = null; au.pause(); URL.revokeObjectURL(silURL);
        if (waiting) toast('');
        q.forEach(function (it) { URL.revokeObjectURL(it.url); }); q = [];
        if (curItem) { URL.revokeObjectURL(curItem.url); curItem = null; }
      }
    };
  }

  function piperStop(jump) { if (pSink) { pSink.stop(jump); pSink = null; } } /* v113 */

  // misura di quanto è veloce la voce rispetto al parlato (mostrata in fondo alle impostazioni)
  var diag = { gen: 0, aud: 0 };
  /* v156 log nascosto: si sblocca con 5 tocchi sulla riga Versione (ricordato nel browser) */
  var diagUnlocked = false; try { diagUnlocked = localStorage.getItem('lettoreDiag') === '1'; } catch (e) {}
  (function () {
    var el = $('verfissa'), n = 0, t = 0; if (!el) return;
    el.addEventListener('click', function () {
      var now = Date.now(); n = (now - t < 2000) ? n + 1 : 1; t = now;
      if (n >= 5) { /* v157 5 tocchi: mostra o nasconde il log */
        n = 0;
        if (!diagUnlocked) {
          diagUnlocked = true; try { localStorage.setItem('lettoreDiag', '1'); } catch (e) {}
          try { showDiag(); } catch (e) {}
        } else {
          diagUnlocked = false; try { localStorage.removeItem('lettoreDiag'); } catch (e) {}
          var dd = $('diag'); if (dd && dd.parentNode) dd.parentNode.removeChild(dd);
        }
      }
    });
    if (diagUnlocked) { try { showDiag(); } catch (e) {} }
  })();
  function showDiag() {
    if (!diagUnlocked) return; /* v156 */
    var d = $('diag');
    if (!d) {
      d = document.createElement('div'); d.id = 'diag';
      d.style.cssText = 'white-space:pre-wrap;margin-top:18px;font-size:12px;color:var(--mut);text-align:center';
      $('sheet-gen').appendChild(d); /* v156 */
    }
    d.textContent = 'Regolamento: ' + (cspV.length ? cspV.join(' | ') : 'nessuna nota') + '\n' + 'Eventi (v197): ' + (evlog.length ? evlog.join(' | ') : 'nessuno') + '\n' + (diag.gen ? 'Velocità della voce neurale: ×' + (diag.aud / diag.gen).toFixed(1) + ' (sopra 1.0 = scorrevole) · calcolo su ' + (PiperEngine.threads ? PiperEngine.threads() : 1) + ' cuore/i' : '');
  }

  // genera l'audio una frase alla volta, restando sempre un po' avanti rispetto alla voce
  var vMem = new Map(); /* v106 memoria frasi Android */
  var wPend = 0; /* v124 log coda Worker */
  (function () { if (!IS_ANDROID || !window.PiperEngine) return; ['phonemize', 'run'].forEach(function (n) { var o = PiperEngine[n]; if (typeof o !== 'function') return; PiperEngine[n] = function () { var t = Date.now(), p = wPend++; if (p > 0) logEv('v124 ' + n + ' inviato, in coda davanti: ' + p + ' +' + (t - window.v104t) + 'ms'); return o.apply(PiperEngine, arguments).then(function (r) { wPend--; var d = Date.now() - t; if (d > 1500) logEv('v124 ' + n + ' finito dopo ' + d + 'ms (davanti erano ' + p + ')'); return r; }, function (e) { wPend--; throw e; }); }; }); })();
  function piperLoop(st, sink, g, start) {
    var esp = (st.cfg.espeak && st.cfg.espeak.voice) || 'it';
    var preDone = false, preAt = start - 1, preN = 0; /* v126 */
    function prePrev() {
      var p = preAt; while (p > 0 && !spokenText(p)) p--;
      preAt = p - 1; preN++; if (preN >= 3 || p <= 0) preDone = true;
      var t = spokenText(p), ck = pKey + '|' + cfg.rate + '|' + t, t0 = Date.now();
      if (!t || vMem.has(ck)) { logEv('v126 indietro frase ' + p + ' gia pronta'); return Promise.resolve(); }
      return PiperEngine.phonemize(pieces(t), esp).then(function (all) {
        var parts = [], rate = 22050, ch = Promise.resolve();
        all.forEach(function (ids) {
          if (ids && ids.length) ch = ch.then(function () { if (g !== gen) return; return runOne(ids).then(function (r) { rate = r.rate; parts.push(r.pcm); }); });
        });
        return ch.then(function () {
          if (g !== gen || !parts.length) return;
          var gap = Math.round(rate * 0.06), tot = 0, o = 0, x;
          parts.forEach(function (pc) { tot += pc.length + gap; });
          var pcm = new Float32Array(tot - gap);
          for (x = 0; x < parts.length; x++) { pcm.set(parts[x], o); o += parts[x].length + gap; }
          if (peakOf(pcm) >= 0.01 && peakOf(pcm) <= 50) {
            vMem.set(ck, { pcm: pcm, rate: rate }); if (vMem.size > 30) vMem.delete(vMem.keys().next().value);
            logEv('v126 indietro frase ' + p + ' lettere ' + t.length + ' +' + (Date.now() - t0) + 'ms hidden=' + document.hidden);
          }
        });
      }).catch(function () { logEv('v123 precedente non riuscita'); });
    }
    function room() {
      if (g !== gen) return null;
      if (!preDone && start > 0 && /Android/i.test(navigator.userAgent) && sink.ahead() > 10) return prePrev().then(room); /* v127 soglia 10 */
      return sink.ahead() > 45 ? sleepMs(300).then(room) : null;
    }
    // frasi lunghe: calcolate a pezzi (consumano meno memoria: l'iPhone chiude l'app se ne serve troppa) e riunite
    function pieces(t) {
      var MAXP = 150;
      if (t.length <= MAXP) return [t];
      var res = [], cur = '', parts = t.split(/(?<=[,;:])\s+/);
      for (var a = 0; a < parts.length; a++) {
        var pc = parts[a];
        if (pc.length > MAXP) {
          if (cur) { res.push(cur); cur = ''; }
          var ws = pc.split(' '), w = '';
          for (var k = 0; k < ws.length; k++) {
            if ((w + ' ' + ws[k]).length > MAXP && w) { res.push(w); w = ws[k]; } else w = w ? w + ' ' + ws[k] : ws[k];
          }
          if (w) res.push(w);
        } else if ((cur + ' ' + pc).length > MAXP && cur) { res.push(cur); cur = pc; }
        else cur = cur ? cur + ' ' + pc : pc;
      }
      if (cur) res.push(cur);
      return res;
    }
    function peakOf(pcm) { var m = 0, step = Math.max(1, pcm.length >> 12); for (var q = 0; q < pcm.length; q += step) { var v = Math.abs(pcm[q]); if (v !== v) return 99; if (v > m) m = v; } return m; }
    function runOne(ids) {
      phase('calcolo audio (frase ' + runCount + ')');
      return PiperEngine.run(st, ids, cfg.rate).then(function (r) {
        var pk = peakOf(r.pcm);
        if ((pk < 0.01 || pk > 50) && r.pcm.length > 3000) {   // pezzo muto o rovinato: nuovo calcolo con un motore nuovo
          logEv('pezzo muto (picco ' + pk.toFixed(3) + '): rifaccio');
          PiperEngine.forceRecycle();
          return PiperEngine.run(st, ids, cfg.rate);
        }
        return r;
      });
    }
    function batch(k, size) {
      if (g !== gen) return null;
      var idxs = [], texts = [], owner = [];
      for (var j = k; j < sents.length && idxs.length < size; j++) {
        var t = spokenText(j);
        if (t) { idxs.push(j); pieces(t).forEach(function (pt) { texts.push(pt); owner.push(idxs.length - 1); }); }
      }
      if (!idxs.length) { sink.finish(); return null; }
      if (/Android/i.test(navigator.userAgent)) { /* v108 */
        var mKey = function (i) { return pKey + '|' + cfg.rate + '|' + spokenText(idxs[i]); };
        if (vMem.has(mKey(0))) {
          var mp = 0;
          var mEnd = function () {
            logEv('v108 memoria ' + mp + ' frasi +' + (Date.now() - window.v104t) + 'ms hidden=' + document.hidden);
          };
          var mNext = function () {
            if (g !== gen) return null;
            if (mp >= idxs.length) { mEnd(); return batch(idxs[mp - 1] + 1, 8); }
            if (!vMem.has(mKey(mp))) { mEnd(); return batch(idxs[mp], 8); }
            return Promise.resolve(room()).then(function () {
              if (g !== gen) return null;
              var key = mKey(mp), h = vMem.get(key);
              if (!h) return batch(idxs[mp], 8);
              vMem.delete(key); vMem.set(key, h);
              if (mp === 0) logEv('v108 memoria subito +' + (Date.now() - window.v104t) + 'ms hidden=' + document.hidden);
              sink.add(h.pcm, h.rate, idxs[mp]); showDiag();
              mp++;
              return mNext();
            });
          };
          return mNext();
        }
      }
      phase('fonemi frasi ' + k);
      return PiperEngine.phonemize(texts, esp).then(function (all) {
        if (k === start && /Android/i.test(navigator.userAgent)) logEv('v105 fonemi +' + (Date.now() - window.v104t) + 'ms hidden=' + document.hidden);
        var chain = Promise.resolve();
        idxs.forEach(function (si, n) {
          chain = chain.then(function () {
            if (g !== gen) return;
            var mine = []; owner.forEach(function (o, m) { if (o === n && all[m] && all[m].length) mine.push(all[m]); });
            if (!mine.length) return;
            return Promise.resolve(room()).then(function () {
              if (g !== gen) return;
              var ck = pKey + '|' + cfg.rate + '|' + spokenText(si), hit = /Android/i.test(navigator.userAgent) ? vMem.get(ck) : null; /* v106 */
              if (hit) {
                vMem.delete(ck); vMem.set(ck, hit);
                if (k === start) logEv('v106 dalla memoria +' + (Date.now() - window.v104t) + 'ms hidden=' + document.hidden);
                sink.add(hit.pcm, hit.rate, si); showDiag(); return;
              }
              var t0 = performance.now(), parts = [], rate = 22050, ch = Promise.resolve();
              mine.forEach(function (ids) {
                ch = ch.then(function () { if (g !== gen) return; return runOne(ids).then(function (r) { rate = r.rate; parts.push(r.pcm); }); });
              });
              return ch.then(function () {
                if (g !== gen || !parts.length) return;
                var gap = Math.round(rate * 0.06), tot = 0, x;
                parts.forEach(function (pc) { tot += pc.length + gap; });
                var pcm = new Float32Array(tot - gap), o = 0;
                for (x = 0; x < parts.length; x++) { pcm.set(parts[x], o); o += parts[x].length + gap; }
                diag.gen += (performance.now() - t0) / 1000; diag.aud += pcm.length / rate; showDiag();
                lastPend = { i: si, len: sents[si].t.length, t: Date.now(), n: ++runCount }; if (!phTimer) phTimer = setTimeout(phFlush, 4000);
                if (k === start && /Android/i.test(navigator.userAgent)) logEv('v105 audio pronto +' + (Date.now() - window.v104t) + 'ms hidden=' + document.hidden);
                if (/Android/i.test(navigator.userAgent) && peakOf(pcm) >= 0.01 && peakOf(pcm) <= 50) { vMem.set(ck, { pcm: pcm.slice(), rate: rate }); if (vMem.size > 30) vMem.delete(vMem.keys().next().value); } /* v106 */
                sink.add(pcm, rate, si);
              });
            });
          });
        });
        return chain.then(function () { return batch(idxs[idxs.length - 1] + 1, 8); });
      });
    }
    return Promise.resolve(batch(start, 1));   // la prima volta una frase sola, per partire subito
  }

  function piperSpeak(i) {
    playing = true;
    try { localStorage.setItem('lettore-playing', String(Date.now())); } catch (e) {}
    updatePlayBtn();
    show(i);
    var g = ++gen;
    window.speechSynthesis.cancel();
    piperStop(true); if (IS_ANDROID) startKeep(); else stopKeep(); /* v120 */
    diag.gen = 0; diag.aud = 0; window.v104t = Date.now(); logEv('v98 piperSpeak frase ' + i + ' gen=' + g + (/Android/i.test(navigator.userAgent) ? ' hidden=' + document.hidden : '')); /* v104 */
    var sink = makeSink(g);          // va creato subito, dentro il tocco dell'utente
    pSink = sink;
    requestWake();
    if (/Android/i.test(navigator.userAgent)) [0, 500, 2000].forEach(function (ms) { setTimeout(function () { if (g !== gen) return; try { var ms2 = navigator.mediaSession; logEv('v119 +' + ms + 'ms: state=' + ms2.playbackState + ' meta=' + (ms2.metadata ? 'si' : 'no') + ' paused=' + pAudio.paused + ' rs=' + pAudio.readyState + ' t=' + pAudio.currentTime.toFixed(1)); } catch (x) { logEv('v119 errore: ' + x.name); } }, ms); }); /* v119 diagnostica */
    if ('mediaSession' in navigator && window.MediaMetadata) {
      try { var md118 = navigator.mediaSession.metadata; var tt118 = book ? book.title : 'Lettura'; if (/Android/i.test(navigator.userAgent) && md118 && md118.title === tt118 && md118.artist === 'DEMOreader') { logEv('v118 metadata invariati'); } else navigator.mediaSession.metadata = new MediaMetadata({ title: tt118, artist: 'DEMOreader' }); } catch (e) {}
    }
    piperEnsure(voice.def).then(function (st) { if (/Android/i.test(navigator.userAgent)) logEv('v104 voce pronta +' + (Date.now() - window.v104t) + 'ms'); return piperLoop(st, sink, g, i); })
      .catch(function (e) {
        if (g === gen) { pause(); toast('Voce non disponibile: ' + (e && e.message ? e.message : e), 6000); }
      });
  }

  // comandi sulla schermata di blocco dell'iPhone
  function setAct(n, f) { try { navigator.mediaSession.setActionHandler(n, f); } catch (e) {} }
  function mediaButtons() { /* v84: MP3 oppure Piper */
    if (!('mediaSession' in navigator)) return;
    var m = !!mp3Au;
    setAct('play', function () { logEv('banner: PLAY (playing=' + playing + ')');
      if (mp3Au) { var p = mp3Au.play(); if (p && p.catch) p.catch(function () {}); return; }
      if (!playing) resumeOrSpeak(); else if (pSink) { if (!IS_ANDROID) { logEv('v177 iPhone: PLAY con playing=true, resto in lettura'); try { navigator.mediaSession.playbackState = 'playing'; } catch (e) {} return; } softPause(); return; } /* v93 v177 */ armAway();
    });
    setAct('pause', function () { logEv('banner: PAUSA (playing=' + playing + ')'); if (mp3Au) mp3Au.pause(); else if (!playing && pSink && pHold) { resumeOrSpeak(); armAway(); } else softPause(); }); /* v92 */
    setAct('nexttrack', m ? (IS_ANDROID ? function () { logEv('v129 banner MP3: AVANTI'); $('mp3-fwd').onclick(); } : null) : function () { logEv('banner: AVANTI (playing=' + playing + ')'); $('next').onclick(); armAway(); });
    setAct('previoustrack', m ? (IS_ANDROID ? function () { logEv('v129 banner MP3: INDIETRO'); $('mp3-back').onclick(); } : null) : function () { logEv('banner: INDIETRO (playing=' + playing + ')'); $('prev').onclick(); armAway(); });
    setAct('seekbackward', m ? function () { $('mp3-back').onclick(); } : null);
    setAct('seekforward', m ? function () { $('mp3-fwd').onclick(); } : null);
  }
  mediaButtons();

  // ---------- Voci e impostazioni ----------
  function langName(code) {
    try {
      var n = new Intl.DisplayNames(['it'], { type: 'language' }).of(code);
      if (n && n !== code) return n.charAt(0).toUpperCase() + n.slice(1);
    } catch (e) {}
    return code;
  }
  var sysAll = [], lastCount = -1;
  function loadVoices() {
    var all = window.speechSynthesis.getVoices();
    if (!all.length || all.length === lastCount) return;
    lastCount = all.length; sysAll = all;
    buildVoiceList();
  }
  function buildVoiceList() {
    var sel = $('voice');
    sel.innerHTML = '';
    voices = [];
    if (piperDefs.length) {
      var pg = document.createElement('optgroup');
      pg.label = 'Voci neurali · naturali e offline';
      piperDefs.forEach(function (d) {
        var o = document.createElement('option');
        o.value = voices.length;
        o.textContent = d.label + (piperDone[d.key] ? ' ✓' : ' · da scaricare ' + mbText(d.size));
        pg.appendChild(o);
        voices.push({ piper: true, def: d, name: d.label, lang: 'it-IT', voiceURI: 'piper:' + d.key });
      });
      sel.appendChild(pg);
    }
    var seen = {}, groups = {};
    sysAll.forEach(function (v) {
      if (seen[v.voiceURI]) return;
      seen[v.voiceURI] = 1;
      var lg = (v.lang || 'und').replace('_', '-');
      (groups[lg] = groups[lg] || []).push(v);
    });
    var langs = Object.keys(groups).sort(function (a, b) {
      var ai = a.toLowerCase().indexOf('it') === 0 ? 0 : 1;
      var bi = b.toLowerCase().indexOf('it') === 0 ? 0 : 1;
      if (ai !== bi) return ai - bi;
      return langName(a).localeCompare(langName(b), 'it');
    });
    langs.forEach(function (lg) {
      var og = document.createElement('optgroup');
      og.label = langName(lg) + ' · ' + lg;
      groups[lg].sort(function (a, b) { return a.name.localeCompare(b.name); });
      groups[lg].forEach(function (v) {
        var o = document.createElement('option');
        o.value = voices.length; o.textContent = v.name;
        og.appendChild(o); voices.push(v);
      });
      sel.appendChild(og);
    });
    if (!voices.length) return;
    var idx = -1;
    for (var i = 0; i < voices.length; i++) if (voices[i].voiceURI === cfg.voiceURI) idx = i;
    if (idx < 0) {
      // predefinita: la prima voce del telefono in italiano (meglio se Migliorata/Premium)
      for (var f = 0; f < voices.length; f++) if (!voices[f].piper) { idx = f; break; }
      if (idx < 0) idx = 0;
      for (var q = 0; q < voices.length; q++) {
        if (!voices[q].piper && voices[q].lang.toLowerCase().indexOf('it') === 0 && /premium|enhanced|migliorat/i.test(voices[q].name)) { idx = q; break; }
      }
    }
    sel.value = idx; voice = voices[idx];
    var nSys = voices.filter(function (v) { return !v.piper; }).length;
    $('vlabel').textContent = 'Voce (' + nSys + ' sul telefono' + (piperDefs.length ? ' + ' + piperDefs.length + ' neurali' : '') + ')';
  }
  if ('speechSynthesis' in window) {
    loadVoices();
    window.speechSynthesis.onvoiceschanged = loadVoices;
    var vTries = 0;
    var vTimer = setInterval(function () { loadVoices(); if (++vTries > 20) clearInterval(vTimer); }, 500);
  } else {
    alert('Questo browser non supporta la sintesi vocale.');
  }

  // blocco del testo: i tocchi sullo schermo non spostano nulla; si sblocca da qui
  function applyLock() {
    var on = !!cfg.lockText;
    if (on) { $('text').classList.add('locked'); $('v-read').classList.add('tl'); }
    else { $('text').classList.remove('locked'); $('v-read').classList.remove('tl'); }
    $('lock').checked = on;
    $('pos').disabled = on;
    $('totop').disabled = on;
  }
  $('lock').onchange = function () { cfg.lockText = this.checked; saveCfg(); applyLock(); };
  applyLock();
  $('sym').checked = cfg.symbols;
  $('sym').onchange = function () {
    cfg.symbols = this.checked; saveCfg();
    if (playing) speak(cur);
  };
  $('demo').onclick = function () {
    pause();
    if (voice && voice.piper) { speak(cur); return; }
    var u = new SpeechSynthesisUtterance((spokenText(cur) || 'Prova della voce').substring(0, 200));
    if (voice) { u.voice = voice; u.lang = voice.lang; }
    u.rate = cfg.rate; u.pitch = cfg.pitch;
    window._d = u;
    window.speechSynthesis.speak(u);
  };

  function selectVoice(v) {
    voice = v; cfg.voiceURI = v.voiceURI; saveCfg();
    $('voice').value = voices.indexOf(v);
    if (v.piper) piperEnsure(v.def).catch(function () {});   // la preparo subito: all'avvio della lettura sarà già pronta
    if (playing) speak(cur);
  }
  $('voice').onchange = function () {
    var v = voices[parseInt(this.value, 10)], sel = this;
    if (!v) return;
    if (v.piper && !piperDone[v.def.key]) {
      if (!confirm('Scaricare la voce "' + v.def.label + '"?\n\nCirca ' + mbText(v.def.size) +
          ': meglio con il Wi-Fi. Si scarica una volta sola, poi funziona anche senza internet.')) {
        sel.value = voices.indexOf(voice); return;
      }
      pause();
      piperEnsure(v.def).then(function () {
        buildVoiceList();
        for (var i = 0; i < voices.length; i++) if (voices[i].voiceURI === v.voiceURI) { selectVoice(voices[i]); break; }
        toast('Voce pronta ✓', 2500);
      }).catch(function (e) {
        toast('Download non riuscito: ' + (e && e.message ? e.message : e), 6000);
        sel.value = voices.indexOf(voice);
      });
      return;
    }
    selectVoice(v);
  };
  $('rate').step = '0.01'; $('pitch').step = '0.01';   // passo fine: gli stili di voce usano valori come 0.92
  $('rate').value = cfg.rate; $('rv').textContent = cfg.rate + '×';
  $('pitch').value = cfg.pitch; $('pv').textContent = cfg.pitch;
  $('rate').onchange = function () {
    cfg.rate = parseFloat(this.value); saveCfg(); $('rv').textContent = cfg.rate + '×'; syncChips();
    if (playing) speak(cur);
  };
  $('rate').oninput = function () { $('rv').textContent = this.value + '×'; };
  $('pitch').onchange = function () {
    cfg.pitch = parseFloat(this.value); saveCfg(); $('pv').textContent = cfg.pitch; syncChips();
    if (playing) speak(cur);
  };
  $('pitch').oninput = function () { $('pv').textContent = this.value; };
  syncChips();

  // ---------- Timer di spegnimento ----------
  function clearSleep() { if (sleepTimer) { clearTimeout(sleepTimer); sleepTimer = null; } $('sleep').value = '0'; }
  $('sleep').onchange = function () {
    if (sleepTimer) clearTimeout(sleepTimer);
    var m = parseInt(this.value, 10);
    if (m > 0) sleepTimer = setTimeout(function () { pause(); $('sleep').value = '0'; }, m * 60000);
  };

  // ---------- Schermo sempre acceso durante la lettura ----------
  function requestWake() {
    if (!('wakeLock' in navigator) || wake) return;
    navigator.wakeLock.request('screen').then(function (l) {
      wake = l; l.addEventListener('release', function () { wake = null; });
    }).catch(function () {});
  }
  function releaseWake() { if (wake) { wake.release(); wake = null; } }
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible') {
      if (hiddenAt) {
        var tot = Math.round((Date.now() - hiddenAt) / 1000);
        var alive = Math.max(0, Math.round((lastBeat - hiddenAt) / 1000));
        var spoke = lastSpeechAt > hiddenAt ? Math.round((lastSpeechAt - hiddenAt) / 1000) + 's' : 'mai';
        logEv('riacceso dopo ' + tot + 's; app attiva ~' + alive + 's; ultima frase a ' + spoke);
        hiddenAt = 0;
        if (bannerAct) logEv('v66c saltato (banner)'); if (playing && tot > 2 && !bannerAct) { setTimeout(function () { if (playing && document.visibilityState === 'visible') { logEv('riavvio lettura (v66c)'); speak(cur); } }, 400); }
      }
      clearAway();
      if (playing) requestWake();
      if (awayStopped) { awayStopped = false; toast('Lettura fermata dopo ' + AWAY_MIN + ' minuti a schermo spento. Premi Leggi per continuare.', 7000); }
    } else {
      bannerAct = false; if (playing) { hiddenAt = Date.now(); lastBeat = hiddenAt; logEv('schermo spento'); }
      armAway();
    }
  });

  // ---------- Avvio ----------
  updatePlayBtn();
  piperInit();
  openDB().then(function () {
    renderList();
    try {
      var pl = localStorage.getItem('lettore-playing');
      if (pl) {
        var ph = {}; try { ph = JSON.parse(localStorage.getItem('lettore-phase') || '{}'); } catch (e) {}
        var ls = {}; try { ls = JSON.parse(localStorage.getItem('lettore-last') || '{}'); } catch (e) {}
        localStorage.removeItem('lettore-playing');
        crashed = true;
        var ok = ls.t && ls.t >= +pl;
        logEv('CHIUSURA IMPROVVISA: ultima fase "' + (ph.t || '?') + '" a ' + (ph.at && ph.at >= +pl ? Math.round((ph.at - +pl) / 1000) + 's dall\'avvio' : 'tempo ignoto') + '; frasi pronte: ' + (ok ? ls.n : 0));
      }
    } catch (e) {}
    var sh = null;
    try { sh = readShare(); } catch (e) {}
    if (IS_ANDROID && /[?&]cond=1/.test(location.search)) { condTake(); } /* v186 solo Android */
    else if (sh) {
      try { history.replaceState(null, '', location.pathname); } catch (e) {}
      try { localStorage.removeItem('lettore-open'); } catch (e) {}
      artMsg('');
      openSheet('sheet-art');
      if (sh.link) { $('art-url').value = sh.link; setTimeout(function () { $('art-go').click(); }, 300); }
      else { $('art-title').value = sh.title; $('art-text').value = sh.text; artMsg('Ho ricevuto del testo: controlla e tocca «Aggiungi il testo».'); }
    } else {
      try { var lo = localStorage.getItem('lettore-open'); if (lo) openBook(isNaN(+lo) ? lo : +lo); } catch (e) {}
    }
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
  });
  // ---------- Aggiorna l'app senza chiuderla (v25) ----------
  var pgTitle = document.createElement('div'); pgTitle.id = 'pgtitle'; pgTitle.textContent = 'Lista letture e audio'; /* v144 comune: titolo visibile */
  var hdr = $('refresh').parentNode;
  hdr.parentNode.insertBefore(pgTitle, hdr.nextSibling);
  var pgBtn = document.createElement('button'); pgBtn.className = 'ib'; pgBtn.id = 'pgmore';
  pgBtn.setAttribute('aria-label', 'Menu');
  pgBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="currentColor"><circle cx="12" cy="5" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="12" cy="19" r="2"/></svg>';
  hdr.insertBefore(pgBtn, $('refresh').nextSibling);
  var genBtn = document.createElement('button'); genBtn.className = 'ib'; genBtn.id = 'gengear'; /* v153 comune */
  genBtn.setAttribute('aria-label', 'Impostazioni');
  genBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><circle cx="12" cy="12" r="6.5"/><circle cx="12" cy="12" r="2.2"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M5.3 18.7l2.1-2.1M16.6 7.4l2.1-2.1"/></svg>';
  hdr.insertBefore(genBtn, pgBtn);
  genBtn.onclick = function (e) { e.stopPropagation(); closePgMenu(); openSheet('sheet-gen'); };
  /* v165 comune: casetta nelle pagine e menu dalla Home */
  var homeBtn = document.createElement('button'); homeBtn.className = 'ib'; homeBtn.id = 'homebtn';
  homeBtn.setAttribute('aria-label', 'Home');
  homeBtn.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/></svg>';
  hdr.insertBefore(homeBtn, genBtn);
  homeBtn.onclick = function (e) { e.stopPropagation(); closePgMenu(); showView('v-home'); };
  $('homemore').onclick = function (e) { e.stopPropagation(); pgAnchor = $('homemore'); pgBtn.onclick(e); pgAnchor = null; };
  var notifAsk = function () { /* v184 iPhone: chiede il permesso notifiche una volta sola; v185 senza riquadro di conferma, segno lettoreNotif2 */
    try {
      if (navigator.standalone !== true || /Android/i.test(navigator.userAgent)) return;
      if (typeof Notification === 'undefined' || Notification.permission !== 'default') return;
      if (localStorage.getItem('lettoreNotif2')) return;
      localStorage.setItem('lettoreNotif2', '1');
      Notification.requestPermission(function () {});
    } catch (err) {}
  };
  $('homeenter').onclick = function (e) { e.stopPropagation(); notifAsk(); goPage('Lista testi'); }; /* v173 Entra; v184 notifAsk */
  var pgMenu = null; var pgAnchor = null; /* v165 */
  function closePgMenu() { if (pgMenu && pgMenu.parentNode) pgMenu.parentNode.removeChild(pgMenu); pgMenu = null; }
  var curPage = 'Lista testi';
  var curFolder = null;
  pgTitle.onclick = function () { if (curFolder) { curFolder = null; pgTitle.textContent = 'Raccolte'; renderList(); } };
  function goPage(name) { curFolder = null; curPage = name; pgTitle.textContent = (name === 'Lista testi') ? 'Lista letture e audio' : name; closePgMenu(); showView('v-lib'); renderList(); } /* v144 comune; v165 */
  pgBtn.onclick = function (e) {
    e.stopPropagation();
    if (pgMenu) { closePgMenu(); return; }
    pgMenu = document.createElement('div'); pgMenu.id = 'pgmenu';
    ['\uD83D\uDCCB Lista letture e audio', '\uD83D\uDCD6 In lettura', '\uD83D\uDCDA Raccolte', '\uD83C\uDF1F Preferiti', '\uD83D\uDCD8 Guida step to step'].forEach(function (t) { /* v174 menu e guida */
      var x = document.createElement('button'); x.textContent = t;
      x.onclick = function () { var nm = t.slice(3); if (nm === 'Guida step to step') { closePgMenu(); openSheet('sheet-guida'); return; } goPage(nm === 'Lista letture e audio' ? 'Lista testi' : nm); }; /* v144 comune */
      pgMenu.appendChild(x);
    });
    var r = (pgAnchor || pgBtn).getBoundingClientRect(); /* v165 */
    pgMenu.style.top = (r.bottom + 4) + 'px';
    pgMenu.style.right = (window.innerWidth - r.right) + 'px';
    document.body.appendChild(pgMenu);
  };
  document.addEventListener('click', function () { closePgMenu(); });
  $('refresh').onclick = function () {
    var btn = this;
    if (btn.classList.contains('spin')) return;
    btn.classList.add('spin');
    setStatus('Aggiornamento in corso…');
    var files = ['./', 'index.html', 'app.js', 'sw.js', 'manifest.webmanifest'];
    // cache:'reload' salta la copia temporanea del browser e scarica davvero la versione nuova
    Promise.all(files.map(function (f) { return fetch(f, { cache: 'reload' }).then(function (r) { if (!r.ok) throw new Error('http'); }); }))
      .then(function () {
        if (!('serviceWorker' in navigator)) return;
        return navigator.serviceWorker.getRegistration().then(function (reg) { return reg ? reg.update() : null; }).catch(function () {});
      })
      .then(function () { setTimeout(function () { location.reload(); }, 400); })
      .catch(function () {
        btn.classList.remove('spin');
        setStatus('Impossibile aggiornare: controlla la connessione.');
        setTimeout(function () { setStatus(''); }, 4000);
      });
  };

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
