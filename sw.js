/* 離線快取：App 本體優先用快取並在背景更新；地圖圖磚與照片看過就存起來；API 先走網路、失敗用快取 */
const VERSION = 'nz-v1';
const SHELL = `${VERSION}-shell`, TILES = 'nz-tiles', API = 'nz-api';
const SHELL_FILES = [
  './', 'index.html', 'css/style.css', 'js/data.js', 'js/app.js', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png',
  'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css', 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js',
  'https://cdn.jsdelivr.net/npm/sortablejs@1.15.2/Sortable.min.js'
];
const TILE_HOSTS = /tile\.openstreetmap\.org|basemaps\.cartocdn\.com|tile\.opentopomap\.org|server\.arcgisonline\.com|upload\.wikimedia\.org|thumb\.wikimedia\.org|fonts\.gstatic\.com/;
const API_HOSTS = /wikipedia\.org\/w\/api|commons\.wikimedia\.org\/w\/api|router\.project-osrm\.org|api\.open-meteo\.com|fonts\.googleapis\.com/;
const MAX_TILES = 3000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(SHELL).then(c => Promise.all(SHELL_FILES.map(u => c.add(u).catch(() => null)))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.endsWith('-shell') && k !== SHELL).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});

let trimming = false;
async function trim() {
  if (trimming) return; trimming = true;
  try { const c = await caches.open(TILES); const ks = await c.keys(); for (let i = 0; i < ks.length - MAX_TILES; i++) await c.delete(ks[i]); }
  finally { trimming = false; }
}

self.addEventListener('fetch', e => {
  const req = e.request; if (req.method !== 'GET') return;
  const url = req.url;
  if (TILE_HOSTS.test(url)) {
    e.respondWith(caches.open(TILES).then(async c => {
      const hit = await c.match(req); if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') { c.put(req, res.clone()); if (Math.random() < .05) trim(); }
      return res;
    }));
    return;
  }
  if (API_HOSTS.test(url)) {
    e.respondWith(fetch(req).then(res => { if (res.ok) caches.open(API).then(c => c.put(req, res.clone())); return res; })
      .catch(() => caches.match(req).then(r => r || new Response('{"offline":true}', { status: 503, headers: { 'Content-Type': 'application/json' } }))));
    return;
  }
  const same = new URL(url).origin === self.location.origin;
  if (same || /unpkg\.com|cdn\.jsdelivr\.net/.test(url)) {
    e.respondWith(caches.open(SHELL).then(async c => {
      const hit = await c.match(req, { ignoreSearch: same });
      const net = fetch(req).then(res => { if (res.ok) c.put(req, res.clone()); return res; }).catch(() => null);
      if (hit) { e.waitUntil(net); return hit; }
      const res = await net;
      return res || (req.mode === 'navigate' ? c.match('index.html') : Response.error());
    }));
  }
});
