// Boxenfunk Manager Offline-Speicher. Bei jeder neuen Spielversion VERSION erhöhen.
const VERSION = 'v13';
const CACHE = 'boxenfunk-' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './race3d.js', './fonts/russo-one-latin-400-normal.woff2', './fonts/exo-2-latin-wght-normal.woff2'];
const BILDER = [
  './img/app/icon-180.png',
  './img/app/icon-192.png',
  './img/app/icon-32.png',
  './img/app/icon-512.png',
  './img/app/icon-maskable-192.png',
  './img/app/icon-maskable-512.png',
  './img/autos/formel-nachwuchs.png',
  './img/autos/gt.png',
  './img/autos/kart.png',
  './img/autos/koenigsklasse.png',
  './img/autos/prototyp.png',
  './img/banner/duenen.jpg',
  './img/banner/kartbahn.jpg',
  './img/banner/nacht.jpg',
  './img/banner/park.jpg',
  './img/banner/stadt.jpg',
  './img/banner/trocken.jpg',
  './img/banner/tropen.jpg',
  './img/banner/wald.jpg',
  './img/banner/wueste.jpg',
  './img/boden/asphalt.jpg',
  './img/boden/kies.jpg',
  './img/boden/rasen.jpg',
  './img/boden/sand.jpg',
  './img/boden/stadt.jpg',
  './img/illus/aero.png',
  './img/illus/boxencrew.png',
  './img/illus/motor.png',
  './img/illus/zuverlaessigkeit.png',
  './img/klassen/formel-nachwuchs.png',
  './img/klassen/gt.png',
  './img/klassen/kart.png',
  './img/klassen/koenigsklasse.png',
  './img/klassen/prototyp.png',
  './img/menue/ergebnis.jpg',
  './img/menue/meistertitel.jpg',
  './img/menue/titel-hoch.jpg',
  './img/menue/titel-quer.jpg',
  './img/szenerie/baum-1.png',
  './img/szenerie/garage.png',
  './img/szenerie/nadelbaum-1.png',
  './img/szenerie/palme-1.png',
  './img/szenerie/tribuene.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE).then(() =>
    Promise.all(BILDER.map(u => c.add(u).catch(() => {})))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k.startsWith('boxenfunk-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Spielseite: erst online versuchen (neue Version), sonst aus dem Speicher.
  if (req.mode === 'navigate') {
    e.respondWith(fetch(req.url, {cache: 'no-store', credentials: 'same-origin'}).then(res => {
      const copy = res.clone(); caches.open(CACHE).then(c => c.put('./index.html', copy)); return res;
    }).catch(() => caches.match('./index.html')));
    return;
  }
  // Alles andere (Bilder, Schriften): aus dem Speicher, sonst laden und merken.
  if (url.origin === location.origin || url.hostname.endsWith('gstatic.com') || url.hostname.endsWith('googleapis.com')) {
    e.respondWith(caches.match(req, {ignoreSearch: true}).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
  }
});
