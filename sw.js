// Service worker del "app shell": solo acelera la carga de los archivos propios
// (HTML/íconos/manifest). Nunca toca Firebase ni los CDN externos, así que los
// pedidos/pagos siguen siendo siempre datos en vivo, nunca de caché.
const CACHE_NAME = 'chiquilin-shell-13.12.26-A';
const TIMEOUT_MS = 3000;

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // nada cross-origin (Firebase, CDN)

  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const netPromise = fetch(req).then(res => {
      cache.put(req, res.clone()).catch(() => {});
      return res;
    });
    netPromise.catch(() => {}); // evitar "unhandled rejection" si pierde la carrera

    try {
      const timeout = new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), TIMEOUT_MS));
      return await Promise.race([netPromise, timeout]);
    } catch (e) {
      const cached = await cache.match(req);
      if (cached) return cached;
      return netPromise; // sin nada en caché: esperar la red lo que tarde
    }
  })());
});
