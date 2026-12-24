// Opens the app with no signal and shows surf alerts. Always tries for the newest version first.
const CACHE = 'surfnod-v13';
const SHELL = ['./', './app.js', './app.css', './model.js', './scene3d.js', './wavepic.js', './greet.js', './find.js', './beaches.js', './coast.js', './install.js', './welcome.webp', './surfer.bin', './shark.webp', './whale.webp', './grain.webp', './fonts/knewave.woff2', './fonts/barlow-500.woff2', './fonts/barlow-600.woff2', './fonts/barlow-700.woff2', './manifest.webmanifest', './icon-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => /^(tura-surf|surfnod)-/.test(n) && n !== CACHE).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || u.pathname.startsWith('/api/')) return;
  const home = e.request.mode === 'navigate' && /\/(index\.html)?$/.test(u.pathname), key = home ? './' : e.request;
  if (/\.woff2$/.test(u.pathname)) { e.respondWith(caches.match(key).then(m => m || fetch(e.request))); return; }
  e.respondWith(fetch(e.request).then(r => {
    if (r.ok) { const cp = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, cp))); }
    return r;
  }).catch(async () => (await caches.match(key)) || Response.error()));
});
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch (x) { }
  e.waitUntil(self.registration.showNotification(String(d.title || 'SurfNod').slice(0, 120), { body: String(d.body || '').slice(0, 300), icon: 'icon-192.png', badge: 'badge-96.png', tag: String(d.tag || 'surf').slice(0, 40), data: { url: /^\.\/\?[\w=&-]*$/.test(d.url || '') ? d.url : './' } }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL(e.notification.data && e.notification.data.url || './', self.registration.scope).href;
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async cl => {
    for (const c of cl) if ('navigate' in c) try { await c.navigate(url); return await c.focus(); } catch (x) { }
    return self.clients.openWindow(url);
  }));
});
