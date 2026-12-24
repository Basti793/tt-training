// Offline-Speicher: Die App startet immer sofort aus dem Speicher, auch bei schlechtem Netz in der Halle.
// Im Hintergrund wird nach einer neuen Version gesucht. Erst wenn alle Dateien vollständig geladen sind,
// werden sie zusammen ausgetauscht; die App zeigt dann „Neue Version laden“ an.
// VERSION nur ändern, wenn Dateien wegfallen oder umbenannt werden.
const VERSION = 'tt-v4';
const FILES = [
  './', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/data.js', 'js/diagram.js', 'js/dose.js', 'js/session.js', 'js/store.js', 'js/voice.js',
  'audio/stimme.json', 'audio/stimme.bin',
  'fonts/barlow-400.woff2', 'fonts/barlow-500.woff2', 'fonts/barlow-600.woff2', 'fonts/barlow-700.woff2',
  'fonts/barlowc-600.woff2', 'fonts/barlowc-700.woff2',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

let checking = null;
function check() {
  checking = checking || refresh().catch(() => {}).finally(() => { checking = null; });
  return checking;
}
async function refresh() {
  const cache = await caches.open(VERSION);
  const changed = (await Promise.all(FILES.map(async f => {
    const res = await fetch(f, { cache: 'no-cache' });
    if (!res.ok) throw new Error(f);
    const neu = new Uint8Array(await res.clone().arrayBuffer()), hit = await cache.match(f);
    const alt = hit && new Uint8Array(await hit.arrayBuffer());
    return alt && alt.length === neu.length && alt.every((b, i) => b === neu[i]) ? null : [f, res];
  }))).filter(Boolean);
  if (!changed.length) return;
  await Promise.all(changed.map(([f, res]) => cache.put(f, res)));
  (await self.clients.matchAll()).forEach(c => c.postMessage('neue-version'));
}

self.addEventListener('message', e => { if (e.data === 'pruefen') e.waitUntil(check()); });

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const cache = await caches.open(VERSION);
    const hit = await cache.match(req, { ignoreSearch: true });
    if (hit) return hit;
    try { return await fetch(req); } catch { return (req.mode === 'navigate' && await cache.match('index.html')) || Response.error(); }
  })());
});
