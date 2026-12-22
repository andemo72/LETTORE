// Service worker: salva i file dell'app nel telefono per farla funzionare offline.
// Strategia: prima prova la rete (così gli aggiornamenti arrivano da soli), se è offline usa la copia salvata.
var CACHE = 'lettore-v196';
var CSP = "default-src 'self'; script-src 'self' 'sha256-bd9QJcgCY3atjuJd/PCskr4UDyttQrioYldSH4mMjPA=' 'sha256-tv3JKXzR9T2MYK5KLJARQ7vppzyWteSCQG5FOrlbnhY=' 'wasm-unsafe-eval'; worker-src 'self' blob:; style-src 'self' 'unsafe-inline'; connect-src 'self' blob: https://huggingface.co https://*.huggingface.co https://*.hf.co https://lettore-articoli-bbc4.topaus123.workers.dev; img-src 'self' data: blob:; media-src 'self' data: blob:; font-src 'self' data:; object-src 'none'; frame-src 'none'; base-uri 'self'; form-action 'self'"; /* v194 */
var FILES = [
  './', 'index.html', 'app.js', 'home.jpg', 'manifest.webmanifest',
  'icon-180.png', 'icon-192.png', 'icon-512.png', 'icon-maskable-512.png',
  'lib/jszip.min.js', 'lib/pdf.min.mjs', 'lib/pdf.worker.min.mjs', 'lib/mammoth.browser.min.js',
  'lib/wasm/jbig2.wasm', 'lib/wasm/openjpeg.wasm', 'lib/wasm/qcms_bg.wasm'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return c.addAll(FILES).then(function () {
      // il motore delle voci neurali (piccolo): serve già pronto anche senza internet. Se manca, l'app funziona lo stesso.
      return Promise.all([c.add('lib/piper/engine.js'), c.add('lib/piper/worker.js')].map(function (p) { return p.catch(function () {}); }));
    });
  }));
  self.skipWaiting();
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    // cancella solo le vecchie copie dell'app: le voci scaricate ("piper-voci-v1") restano intatte
    return Promise.all(keys.filter(function (k) { return k.indexOf('lettore-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }));
  self.clients.claim();
});

// intestazioni che rendono l'app "isolata": permettono al calcolo della voce di usare più cuori del telefono
function iso(r) {
  if (!r || r.status === 0 || r.type === 'opaque') return r;
  var h = new Headers(r.headers);
  h.set('Cross-Origin-Opener-Policy', 'same-origin');
  h.set('Cross-Origin-Embedder-Policy', 'require-corp');
  var piper = /\/lib\/piper\/worker\.js(\?|$)/.test(r.url); /* v196: solo l'operaio voce può avviare programmi creati al momento */
  h.set('Content-Security-Policy-Report-Only', piper ? CSP.replace("script-src 'self'", "script-src 'self' blob:") : CSP);
  return new Response(r.body, { status: r.status, statusText: r.statusText, headers: h });
}

/* v186 Android: condividi un file verso l'app. I file arrivano in POST: li metto nel cassetto temporaneo "cond-tmp" e rimando l'app a index.html?cond=1 */
function condGo(q) { return Response.redirect(new URL('index.html' + q, self.location).href, 303); }
function condPost(req) {
  return req.formData().then(function (fd) {
    var files = fd.getAll('file').filter(function (f) { return f && typeof f === 'object' && f.name; });
    if (!files.length) {
      var q = [];
      ['title', 'text', 'url'].forEach(function (k) { var v = fd.get(k); if (typeof v === 'string' && v) q.push(k + '=' + encodeURIComponent(v)); });
      return condGo(q.length ? '?' + q.join('&') : '');
    }
    return caches.delete('cond-tmp').then(function () { return caches.open('cond-tmp'); }).then(function (c) {
      return Promise.all(files.map(function (f, i) {
        return c.put(new Request(new URL('cond/' + i, self.location).href), new Response(f, { headers: { 'Content-Type': f.type || 'application/octet-stream', 'X-Name': encodeURIComponent(f.name) } }));
      }));
    }).then(function () { return condGo('?cond=1'); });
  }).catch(function () { return condGo(''); });
}

self.addEventListener('fetch', function (e) {
  if (e.request.method === 'POST' && /\/index\.html$/.test(new URL(e.request.url).pathname)) { e.respondWith(condPost(e.request)); return; }
  if (e.request.method !== 'GET') return;
  // le voci scaricate da altri siti (Hugging Face) hanno una loro memoria: qui non le copio
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request).then(function (resp) {
      // i grossi programmi delle voci neurali se li salva da solo il motore (nella memoria delle voci): qui non li copio
      var big = /\/lib\/piper\/(ort|piper_phonemize)/.test(e.request.url);
      var shared = /[?&](url|text|title|cond)=/.test(e.request.url);
      if (resp && resp.ok && !big && !shared) {
        var copy = resp.clone();
        caches.open(CACHE).then(function (c) { c.put(e.request, copy); });
      }
      return iso(resp);
    }).catch(function () {
      return caches.match(e.request, { ignoreSearch: true }).then(iso);
    })
  );
});
