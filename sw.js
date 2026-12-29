const CACHE_NAME = 'io2-solver-pwa-v6';
const ASSETS = [
  './',
  './index.html',
  './styles.css',
  './manifest.webmanifest',
  './icons/icon.svg',
  './js/solvers/simplex.js',
  './js/solvers/networks.js',
  './js/solvers/decisions.js',
  './js/solvers/markov.js',
  './js/solvers/queues.js',
  './js/ui/grid.js',
  './js/ui/charts.js',
  './js/modules/u1_goals.js',
  './js/modules/u2_networks.js',
  './js/modules/u3_decisions.js',
  './js/modules/u4_markov.js',
  './js/modules/u5_queues.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) return cached;
      return fetch(event.request).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => cached);
    })
  );
});
