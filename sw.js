// sw.js — Нейро-Конвейер 11.0 — OFFLINE-FIRST
const CACHE = 'neuro-v2';

// Все файлы сайта — кэшируем сразу при установке
const CORE_FILES = [
  '/',
  '/index.html',
  '/manifest.json',
  '/icon-192.png',
  '/icon-512.png'
];

const FONT_HOSTS = ['fonts.googleapis.com', 'fonts.gstatic.com'];

// ── УСТАНОВКА: качаем всё сразу ──
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE).then(cache => {
      // Кэшируем по одному — если один упадёт, остальные сохранятся
      return Promise.allSettled(
        CORE_FILES.map(url => cache.add(url).catch(e => console.warn('cache miss:', url, e)))
      );
    }).then(() => self.skipWaiting())
  );
});

// ── АКТИВАЦИЯ: чистим старый кэш ──
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// ── FETCH: Cache-first для всего ──
self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try { url = new URL(req.url); } catch { return; }

  const isFont = FONT_HOSTS.some(h => url.hostname === h);

  event.respondWith(
    caches.open(CACHE).then(async cache => {
      const cached = await cache.match(req);
      if (cached) return cached;                          // из кэша — мгновенно

      try {
        const mode = isFont ? 'cors' : 'same-origin';
        const response = await fetch(req, isFont ? { mode } : {});
        if (response.ok || (isFont && response.status === 0)) {
          cache.put(req, response.clone());               // сохраняем на будущее
        }
        return response;
      } catch {
        // Офлайн — возвращаем главную страницу
        const fallback = await cache.match('/index.html');
        if (fallback) return fallback;
        return new Response('<h1>Офлайн</h1>', { headers: { 'Content-Type': 'text/html' } });
      }
    })
  );
});
