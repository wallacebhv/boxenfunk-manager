// Boxenfunk Manager Offline-Speicher. Bei jeder neuen Spielversion VERSION erhöhen.
const VERSION = 'v17';
const CACHE = 'boxenfunk-' + VERSION;
const CORE = ['./', './index.html', './manifest.webmanifest', './race3d.js', './fonts/russo-one-latin-400-normal.woff2', './fonts/exo-2-latin-wght-normal.woff2', './fonts/icons.woff2'];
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
  './img/bereich/buero.jpg',
  './img/bereich/garage.jpg',
  './img/bereich/hintergrund.jpg',
  './img/bereich/rennstart.jpg',
  './img/bereich/sieger.jpg',
  './img/bereich/team.jpg',
  './img/bereich/wertung.jpg',
  './img/boden/asphalt.jpg',
  './img/boden/kies.jpg',
  './img/boden/rasen.jpg',
  './img/boden/sand.jpg',
  './img/boden/stadt.jpg',
  './img/designs/formel-nachwuchs-blitz.webp',
  './img/designs/formel-nachwuchs-carbon.webp',
  './img/designs/formel-nachwuchs-flammen.webp',
  './img/designs/formel-nachwuchs-krallen.webp',
  './img/designs/formel-nachwuchs-linien.webp',
  './img/designs/formel-nachwuchs-splitter.webp',
  './img/designs/formel-nachwuchs-streifen.webp',
  './img/designs/formel-nachwuchs-waben.webp',
  './img/designs/gt-blitz.webp',
  './img/designs/gt-linien.webp',
  './img/designs/gt-splitter.webp',
  './img/designs/gt-streifen.webp',
  './img/designs/helm-adler.webp',
  './img/designs/helm-blitz.webp',
  './img/designs/helm-carbon.webp',
  './img/designs/helm-flammen.webp',
  './img/designs/helm-krallen.webp',
  './img/designs/helm-linien.webp',
  './img/designs/helm-retro.webp',
  './img/designs/helm-splitter.webp',
  './img/designs/helm-sterne.webp',
  './img/designs/helm-streifen.webp',
  './img/designs/helm-waben.webp',
  './img/designs/helm-wolf.webp',
  './img/designs/kart-blitz.webp',
  './img/designs/kart-carbon.webp',
  './img/designs/kart-flammen.webp',
  './img/designs/kart-krallen.webp',
  './img/designs/kart-linien.webp',
  './img/designs/kart-splitter.webp',
  './img/designs/kart-streifen.webp',
  './img/designs/kart-waben.webp',
  './img/fahrer/1.jpg',
  './img/fahrer/2.jpg',
  './img/fahrer/3.jpg',
  './img/fahrer/4.jpg',
  './img/fahrer/5.jpg',
  './img/fahrer/6.jpg',
  './img/fahrer/7.jpg',
  './img/fahrer/8.jpg',
  './img/illus/aero.png',
  './img/illus/boxencrew.png',
  './img/illus/bremsen.png',
  './img/illus/fahrwerk.png',
  './img/illus/getriebe.png',
  './img/illus/motor.png',
  './img/illus/zuverlaessigkeit.png',
  './img/klassen/formel-nachwuchs-lack.webp',
  './img/klassen/formel-nachwuchs.png',
  './img/klassen/gt-lack.webp',
  './img/klassen/gt.png',
  './img/klassen/kart-lack.webp',
  './img/klassen/kart.png',
  './img/klassen/koenigsklasse-lack.webp',
  './img/klassen/koenigsklasse.png',
  './img/klassen/prototyp-lack.webp',
  './img/klassen/prototyp.png',
  './img/menue/ergebnis.jpg',
  './img/menue/meistertitel.jpg',
  './img/menue/titel-hoch.jpg',
  './img/menue/titel-quer.jpg',
  './img/szenerie/baeume.webp',
  './img/szenerie/baum-1.png',
  './img/szenerie/boden-asphalt.jpg',
  './img/szenerie/boden-kies.jpg',
  './img/szenerie/boden-rasen.jpg',
  './img/szenerie/boden-sand.jpg',
  './img/szenerie/garage.png',
  './img/szenerie/horizont-nacht.jpg',
  './img/szenerie/horizont-tag.jpg',
  './img/szenerie/nadelbaum-1.png',
  './img/szenerie/palme-1.png',
  './img/szenerie/publikum.jpg',
  './img/szenerie/tribuene.png',
  './img/tutorial/toni-1.webp',
  './img/tutorial/toni-2.webp',
  './img/wappen/alb.webp',
  './img/wappen/bbr.webp',
  './img/wappen/ber.webp',
  './img/wappen/blw.webp',
  './img/wappen/eis.webp',
  './img/wappen/gfr.webp',
  './img/wappen/grb.webp',
  './img/wappen/kob.webp',
  './img/wappen/nbr.webp',
  './img/wappen/nlm.webp',
  './img/wappen/orp.webp',
  './img/wappen/own.webp',
  './img/wappen/pap.webp',
  './img/wappen/rfr.webp',
  './img/wappen/ros.webp',
  './img/wappen/slw.webp',
  './img/wappen/sma.webp',
  './img/wappen/sro.webp',
  './img/wappen/stb.webp',
  './img/wappen/swg.webp',
  './img/wappen/tih.webp',
  './img/wappen/vio.webp',
  './img/wappen/wbj.webp',
  './img/wappen/wwo.webp'
];

// Beim Update immer frisch laden, nie alte Dateien aus dem Browser-Zwischenspeicher übernehmen.
const neu = u => new Request(u, {cache: 'reload'});
self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE.map(neu)).then(() =>
    Promise.all(BILDER.map(u => c.add(neu(u)).catch(() => {})))))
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
