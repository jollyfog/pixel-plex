// Pixel Plex service worker: lets the Home Screen app open without internet.
// The game page is fetched fresh when online (so updates arrive) and falls back to the cached copy offline.
const V = 'pp-v2.5.0', RT = 'pp-rt';
const CORE = ['/', '/index.html', '/manifest.webmanifest', '/icon-180.png', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(V).then(c => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('pp-v') && k !== V).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
const timeout = (p, ms) => Promise.race([p, new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), ms))]);
self.addEventListener('fetch', e => {
  const r = e.request; if (r.method !== 'GET') return;
  const u = new URL(r.url); if (u.pathname.startsWith('/_vercel/')) return; // v2.4: Vercel's own files always come from the network
  if (r.mode === 'navigate' || (u.origin === location.origin && (u.pathname === '/' || u.pathname.endsWith('.html')))) {
    e.respondWith(timeout(fetch(r), 5000).then(res => { if (res.ok) { const c = res.clone(); caches.open(V).then(ca => ca.put('/index.html', c)); } return res; })
      .catch(() => caches.match('/index.html').then(m => m || caches.match('/'))));
    return;
  }
  if (u.origin === location.origin || /(^|\.)(jsdelivr\.net|googleapis\.com|gstatic\.com)$/.test(u.hostname)) {
    e.respondWith(caches.match(r).then(m => m || fetch(r).then(res => {
      if (res.ok || res.type === 'opaque') { const c = res.clone(); caches.open(u.origin === location.origin ? V : RT).then(ca => ca.put(r, c)); }
      return res;
    })));
  }
});
