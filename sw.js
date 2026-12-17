// Network first, so updates show up right away. The saved copy is only used offline.
const C = 'expedition';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(C).then(c => c.addAll(['./', 'game.js', 'style.css', 'fonts/unbounded.woff2', 'fonts/lexend.woff2', 'manifest.webmanifest', 'icon-192.png']))); });
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => { if (e.request.method !== 'GET' || !e.request.url.startsWith(self.registration.scope)) return; e.respondWith(fetch(e.request).then(r => { if (r.ok) { const k = r.clone(); e.waitUntil(caches.open(C).then(c => c.put(e.request, k))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }))); });
