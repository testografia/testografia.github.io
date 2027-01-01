// Testografia: service worker.
// 1) Conserva una copia dell'app, cosi' si apre anche senza rete (con la rete si prende sempre la versione piu' recente).
// 2) Riceve le testografie condivise dal pulsante «Condividi» del telefono e le passa all'app.
const CACHE_APP = 'testografia-app-v516';
const CACHE_CONDIVISI = 'testografia-condivisi';
const FILE_APP = ['./', 'index.html', 'manifest.webmanifest', 'icona-192.png', 'icona-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE_APP).then(c => c.addAll(FILE_APP)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('testografia-app-') && n !== CACHE_APP).map(n => caches.delete(n)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  // la testografia condivisa: si mette da parte e si apre l'app
  if (e.request.method === 'POST' && url.pathname.endsWith('/condividi')) {
    e.respondWith((async () => {
      try {
        const dati = await e.request.formData();
        const file = dati.get('testografia');
        if (file && file.size) {
          const c = await caches.open(CACHE_CONDIVISI);
          await c.put('/condiviso', new Response(file, { headers: { 'Content-Type': file.type || 'application/octet-stream', 'X-Nome': encodeURIComponent(file.name || 'testografia.pdf') } }));
        }
      } catch (err) {}
      return Response.redirect(new URL('./?condiviso=1', self.registration.scope).href, 303);
    })());
    return;
  }
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.endsWith('.mp4')) return;     // il video non si conserva
  if (url.pathname.startsWith(new URL(self.registration.scope).pathname + 'progetto/')) return;   // v516: la pagina del progetto non passa dal service worker (non sostituisce la copia dell'app)
  // prima la rete, poi la copia conservata
  // la pagina si chiede sempre al sito, senza copie intermedie: cosi' ogni aggiornamento arriva subito
  e.respondWith(fetch(e.request, e.request.mode === 'navigate' ? { cache: 'no-store' } : {}).then(r => {
    if (r && r.ok && (e.request.mode === 'navigate' || FILE_APP.some(f => url.pathname.endsWith(f.replace('./', '/'))))) {
      const copia = r.clone(); caches.open(CACHE_APP).then(c => c.put(e.request.mode === 'navigate' ? 'index.html' : e.request, copia));
    }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
});
