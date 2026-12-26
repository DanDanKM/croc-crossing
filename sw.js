// Offline support: app files are network-first (so updates arrive), voice clips, music, icons and the font are cache-first.
const SHELL = 'croc-shell-v12', MEDIA = 'croc-media-v1', FONTS = 'croc-fonts-v1';
const FILES = ['./', 'index.html', 'content.js', 'lines.js', 'qr.js', 'core.js', 'fun.js', 'questions.js', 'hop.js', 'map.js', 'fish.js', 'surf.js', 'car.js', 'safari.js', 'sanct.js', 'boat.js', 'skate.js', 'hacky.js', 'judo.js', 'clap.js', 'code.js', 'check.js', 'design.js', 'eggs.js', 'manifest.webmanifest', 'manifest-friend.webmanifest', 'share.html', 'icons/apple-touch-icon.png', 'icons/icon-192.png', 'icons/icon-512.png', 'voice/index.json', 'music/map.mp3', 'music/game.mp3'];
self.addEventListener('install', e => { e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
// other games live on the same web address: only ever delete this game's own old caches
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('croc-') && ![SHELL, MEDIA, FONTS].includes(k)).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
// a hotel / airport wifi login page comes back as a 200 HTML page: never cache that in place of a game file
const looksRight = (u, r) => r.ok && !r.redirected && (!/\.(json|js|webmanifest|mp3|png)$/.test(u.pathname) || !/text\/html/i.test(r.headers.get('content-type') || ''));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  if (/^fonts\.(googleapis|gstatic)\.com$/.test(u.hostname)) { // the Baloo 2 font: saved the first time, so letters look the same offline
    e.respondWith(caches.open(FONTS).then(c => c.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (r.ok || r.type === 'opaque') { const copy = r.clone(); e.waitUntil(c.put(e.request, copy)); }
      return r;
    }))));
    return;
  }
  if (u.origin !== location.origin) return;
  if (/\/(voice\/.+\.mp3|music\/.+\.mp3|icons\/)/.test(u.pathname)) {
    // any cache first (the map + game music are pre-cached with the app), then the network
    e.respondWith(caches.match(e.request).then(hit => hit || fetch(e.request).then(r => {
      if (looksRight(u, r)) { const copy = r.clone(); e.waitUntil(caches.open(MEDIA).then(c => c.put(e.request, copy))); }
      return r;
    })));
    return;
  }
  e.respondWith(fetch(e.request).then(r => { if (looksRight(u, r)) { const copy = r.clone(); e.waitUntil(caches.open(SHELL).then(c => c.put(e.request, copy))); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true }).then(hit => hit || (e.request.mode === 'navigate' ? caches.match('index.html') : Response.error()))));
});
