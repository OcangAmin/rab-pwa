// Service worker: menyimpan kerangka aplikasi supaya bisa dibuka tanpa internet.
const CACHE = 'rab-cepat-v11';
const BERKAS = ['./', './index.html', './style.css', './app.js', './manifest.json', './icon.svg'];

// 'reload': ambil dari server, bukan simpanan HTTP browser yang bisa masih versi lama
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(BERKAS.map((b) => new Request(b, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((nama) => Promise.all(nama.filter((n) => n !== CACHE).map((n) => caches.delete(n))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => {
      const salin = res.clone();
      caches.open(CACHE).then((c) => c.put(e.request, salin));
      return res;
    }).catch(() => caches.match('./index.html')))
  );
});
