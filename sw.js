// Lets the site open without internet and be installed. Models are cached by js/ai.js.
const NAME = 'limpede-app-fe60a309', CORE = ["./", "style.css", "fonts.css", "img/cat-mic.png", "img/china-mic.png", "img/coffee-mic.png", "img/cutout.webp", "img/erase.webp", "img/flower-mic.png", "img/inel.webp", "fonts/geologica-latin-ext-wght-normal.woff2", "fonts/geologica-latin-wght-normal.woff2", "fonts/onest-latin-ext-wght-normal.woff2", "fonts/onest-latin-wght-normal.woff2", "js/local.js", "js/app.js"];
addEventListener('install', e => e.waitUntil(caches.open(NAME).then(c => c.addAll(CORE)).then(() => skipWaiting())));
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('limpede-app-') && n !== NAME).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || /\/models\/|\.wasm|\.data\.js$/.test(u.pathname)) return;
  // Fresh copy first, so a new version shows at once; the saved copy is for when there is no internet.
  e.respondWith(caches.open(NAME).then(async c => {
    const saved = () => c.match(e.request, { ignoreSearch: true });
    if (/\/(fonts|img)\//.test(u.pathname)) { const s = await saved(); if (s) return s; }
    try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; }
    catch (err) { const s = await saved(); if (s) return s; throw err; }
  }));
});
