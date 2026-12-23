const CACHE = 'quran-lessons-v19';
const DATA = 'quran-data-v1';
const CORE = ['./', './index.html', './quran.html', './duas.html', './guides.html', './ramadhan.html', './qibla.html', './nearby.html', './wmm.js', './manifest.webmanifest'];
const OPTIONAL = ['./icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(CORE);
    await Promise.allSettled(OPTIONAL.map(url => cache.add(url)));
    self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k !== CACHE && k !== DATA).map(k => caches.delete(k)));
    self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Cache-first for Google Fonts so Arabic calligraphy works offline
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      try {
        const fresh = await fetch(event.request);
        if (fresh.ok) cache.put(event.request, fresh.clone());
        return fresh;
      } catch {
        return new Response('', { status: 504 });
      }
    })());
    return;
  }

  // Saved copy first for surahs and tafsir already opened
  if (url.hostname === 'api.alquran.cloud' || url.pathname.startsWith('/gh/spa5k/tafsir_api')) {
    event.respondWith((async () => {
      const cache = await caches.open(DATA);
      const cached = await cache.match(event.request);
      if (cached) return cached;
      const fresh = await fetch(event.request);
      if (fresh.ok) event.waitUntil(cache.put(event.request, fresh.clone()));
      return fresh;
    })());
    return;
  }

  // Network-first with cache fallback for same-origin app files
  if (url.origin === self.location.origin) {
    event.respondWith((async () => {
      const cache = await caches.open(CACHE);
      try {
        const fresh = await fetch(event.request);
        if (fresh.ok) cache.put(event.request, fresh.clone());
        return fresh;
      } catch {
        const cached = await cache.match(event.request);
        return cached || cache.match('./index.html');
      }
    })());
  }
});