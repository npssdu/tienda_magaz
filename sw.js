/*
  Service Worker (PWA)
  - Cachea el "app shell" para carga rápida / modo offline.
  - Estrategia: cache-first para assets, network-first para navegación.

  Importante: para que el SW funcione necesitas servir el proyecto por HTTP(S)
  (por ejemplo con `python -m http.server`).
*/

const CACHE_NAME = 'magaz-shell-v16';

// Archivos esenciales (app shell)
const APP_SHELL = [
  './',
  './index.html',
  '/style.css?v=16',
  '/script.js?v=16',
  './manifest.json',
  './productos.csv',
  './assets/logo.svg',
  './icons/icon-192.svg',
  './icons/icon-512.svg',
  './icons/maskable.svg',
  './publicidad/publicidad1.jpg',
  './publicidad/publicidad2.jpg',
  './publicidad/publicidad3.jpg',
  './imagenes/labial-rose.jpg',
  './imagenes/producto1.jpeg',
  './imagenes/producto2.jpeg',
  './imagenes/producto3.jpeg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      await cache.addAll(APP_SHELL);
      await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener('fetch', (event) => {
  const request = event.request;

  // Solo GET y solo mismo origen
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // Navegación: intenta red y cae al index cacheado (SPA-like)
  if (request.mode === 'navigate') {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedIndex = await cache.match('./index.html');

        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            cache.put('./index.html', networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return (
            cachedIndex ||
            new Response('Offline', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            })
          );
        }
      })()
    );

    return;
  }

  // Catálogo CSV: network-first para permitir cambios rápidos
  if (url.pathname.endsWith('productos.csv')) {
    event.respondWith(
      (async () => {
        const cache = await caches.open(CACHE_NAME);
        const cached = await cache.match(request);

        try {
          const networkResponse = await fetch(request);
          if (networkResponse.ok) {
            cache.put(request, networkResponse.clone());
          }
          return networkResponse;
        } catch {
          return (
            cached ||
            new Response('Offline', {
              status: 503,
              headers: { 'Content-Type': 'text/plain; charset=utf-8' }
            })
          );
        }
      })()
    );

    return;
  }

  // Assets: cache-first
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(request);
      if (cached) return cached;

      try {
        const networkResponse = await fetch(request);

        // Cachea respuestas OK de recursos típicos
        const isCacheable = networkResponse.ok && ['script', 'style', 'image', 'font', 'document'].includes(request.destination);
        if (isCacheable) {
          cache.put(request, networkResponse.clone());
        }

        return networkResponse;
      } catch {
        return new Response('Offline', {
          status: 503,
          headers: { 'Content-Type': 'text/plain; charset=utf-8' }
        });
      }
    })()
  );
});
