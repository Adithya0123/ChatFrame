// ═══════════════════════════════════════════════════════════════════════
//  Chatframe — Service Worker (Production Ready)
//  Handles caching for offline functionality
// ═══════════════════════════════════════════════════════════════════════

const CACHE_NAME = 'chatframe-v1.1.2';
const IS_DEV = false;

const STATIC_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './assets/icons/favicon.png',
  './assets/icons/icon-192.png',
  './assets/icons/icon-512.png',
  './src/styles/base.css',
  './src/styles/layout.css',
  './src/styles/components.css',
  './src/styles/responsive.css',
  './src/js/api.js',
  './src/js/auth.js',
  './src/js/chat.js',
  './src/js/crypto.js',
  './src/js/firebase.js',
  './src/js/help.js',
  './src/js/history.js',
  './src/js/main.js',
  './src/js/markdown.js',
  './src/js/mobile.js',
  './src/js/state.js',
  './src/js/theme.js',
];

function log(...args) {
  if (IS_DEV) console.log('[SW]', ...args);
}

self.addEventListener('install', event => {
  log('Installing...');
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache =>
      cache.addAll(STATIC_ASSETS).catch(err => {
        log('Cache addAll partial fail:', err);
      })
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  log('Activating...');
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(k => k !== CACHE_NAME)
          .map(k => {
            log('Deleting old cache:', k);
            return caches.delete(k);
          })
      )
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', event => {
  // Only cache same-origin GET requests; never intercept API POSTs or Firebase traffic
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;

  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
        .catch(() => caches.match('./index.html', { ignoreSearch: true }))
    );
    return;
  }

  event.respondWith(
    caches.match(event.request, { ignoreSearch: true }).then(cached => {
      return (
        cached ||
        fetch(event.request).then(response => {
          if (response.ok) {
            const clone = response.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(event.request, clone));
          }
          return response;
        })
      );
    })
  );
});
