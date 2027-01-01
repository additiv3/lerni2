/* Service Worker: startet die App sofort aus dem Speicher, auch ohne Netz. Neue Versionen lädt er im Hintergrund.
   Vorlage: tools/build.py setzt Build-Kennung und Kürzel aus projekt.json ein und schreibt dist/sw.js.

   Jede Version hat ihren eigenen Speicher (CACHE). Ändert sich diese Datei (neue Build-Kennung), lädt der Browser sie neu,
   install holt die ganze neue Version, activate räumt die alte weg. Danach lädt die Seite neu (Updates in js/main.js).
   Scheitert der Abruf der Seite, scheitert install, und die alte Version bleibt vollständig stehen. */
const CACHE = 'lerni2-d8b6663-20270101025555';
const SEITE = './index.html';
const ASSETS = ['./manifest.webmanifest', './icons/icon-180.png', './icons/icon-192.png', './icons/icon-512.png'];
const frisch = (u) => new Request(u, { cache: 'reload' });

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then(async (c) => {
    const r = await fetch(frisch(SEITE)); if (!r.ok || !(await r.clone().text()).includes('d8b6663-20270101025555')) throw new Error('Seite passt nicht zur Version');   // der Server liefert noch die alte Seite
    await c.put(SEITE, r); await Promise.all(ASSETS.map((u) => c.add(frisch(u)).catch(() => {}))); await self.skipWaiting();
  }));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('lerni2-') && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  if (url.pathname.endsWith('/version.json') || url.pathname.endsWith('/selftest.js') || url.searchParams.has('selftest')) return;   // immer frisch aus dem Netz
  const ziel = req.mode === 'navigate' ? SEITE : req;
  e.respondWith(caches.open(CACHE).then((c) => c.match(ziel, { ignoreSearch: true })).then((hit) => hit || fetch(req)));
});
