/* 紐西蘭旅遊規劃地圖 — 主程式（純 JavaScript + Leaflet） */
(() => {
  'use strict';
  const { CATS, REGIONS, SPOTS, TEMPLATES, TIPS, CAMPER_TIPS = [] } = window.NZ;
  const isCamp = s => !!s && s.c[0] === 'camp';
  const SIGHTS = SPOTS.filter(s => !isCamp(s));
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* ───────── 儲存 ───────── */
  const store = {
    get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* 空間不足時略過 */ } }
  };
  const K = { trips: 'nz.trips.v1', cur: 'nz.cur.v1', custom: 'nz.custom.v1', me: 'nz.me.v1', img: 'nz.img.v1', route: 'nz.route.v1', ui: 'nz.ui.v1' };

  const st = {
    tab: 'explore',
    f: { q: '', island: 'all', region: 'all', cat: 'all', must: false, inView: false, sort: 'rec' },
    me: store.get(K.me, null),
    trips: store.get(K.trips, []),
    cur: store.get(K.cur, null),
    custom: store.get(K.custom, []),
    ui: Object.assign({ osrm: true }, store.get(K.ui, {})),
    activeDay: 0, detail: null, mapMode: null, nearCat: 'all', watchId: null, arrivedAsk: null
  };
  let ALL = [], BY = {};
  const reindex = () => { ALL = SPOTS.concat(st.custom); BY = Object.fromEntries(ALL.map(s => [s.id, s])); };
  reindex();

  /* ───────── 圖示 ───────── */
  const ICON = {
    mountain: '<path d="M2 20 9.5 7l4 7 2.5-4L22 20z"/>',
    lake: '<path d="M12 2.5C8.5 7.6 6 10.8 6 14.2a6 6 0 0 0 12 0c0-3.4-2.5-6.6-6-11.7z"/>',
    coast: '<path d="M2 14.5c2.5-2.6 5-2.6 7.5 0s5 2.6 7.5 0 3.7-2 5-1v3c-1.3-1-2.5-.6-5 1.4s-5 2.6-7.5 0-5-2.6-7.5 0z"/><circle cx="16" cy="7" r="3"/>',
    forest: '<path d="M12 2 5 12.5h3.5L5 17.5h6V22h2v-4.5h6l-3.5-5H19z"/>',
    thermal: '<path d="M7 21c-2-3 2-5 0-8s2-5 0-8M12 21c-2-3 2-5 0-8s2-5 0-8M17 21c-2-3 2-5 0-8s2-5 0-8" fill="none" stroke="#fff" stroke-width="2.2" stroke-linecap="round"/>',
    wildlife: '<circle cx="6" cy="10" r="2.2"/><circle cx="10" cy="5.8" r="2.2"/><circle cx="14.5" cy="5.8" r="2.2"/><circle cx="18.5" cy="10" r="2.2"/><path d="M12.2 11c-3 0-6 4.5-6 7 0 2 1.8 2.6 3.3 2.2 1.1-.3 1.9-.7 2.7-.7s1.6.4 2.7.7c1.5.4 3.3-.2 3.3-2.2 0-2.5-3-7-6-7z"/>',
    culture: '<path d="M12 2.5 2.5 8h19zM4.5 9.5h3v8h-3zm6 0h3v8h-3zm6 0h3v8h-3zM2.5 19h19v2.5h-19z"/>',
    city: '<path d="M3 21V10h5v11zm6.5 0V3h7v18zM18 21v-8h3v8z"/>',
    adventure: '<path d="M13.5 2 4 13.5h6.5L9 22l11-12.5h-6.8z"/>',
    food: '<path d="M6.5 2.5h11c0 5.4-2.2 8.6-5.5 8.6S6.5 7.9 6.5 2.5zM11 11h2v7.5h3.5V21h-9v-2.5H11z"/>',
    camp: '<path d="M12 3.2 1.8 20.5h20.4zm0 6.6 4.6 8.7H7.4z"/>',
    custom: '<path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/>'
  };
  const SV = {
    back: '<svg viewBox="0 0 24 24"><path d="M15.4 4.6 8 12l7.4 7.4-1.4 1.4L5.2 12 14 3.2z"/></svg>',
    nav: '<svg viewBox="0 0 24 24"><path d="M21 3 3 10.5l7 2.5 2.5 7z"/></svg>',
    plus: '<svg viewBox="0 0 24 24"><path d="M11 4h2v7h7v2h-7v7h-2v-7H4v-2h7z"/></svg>',
    check: '<svg viewBox="0 0 24 24"><path d="m9.5 16.2-4.2-4.2-1.4 1.4 5.6 5.6 11-11-1.4-1.4z"/></svg>',
    more: '<svg viewBox="0 0 24 24"><circle cx="5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19" cy="12" r="2"/></svg>',
    pin: '<svg viewBox="0 0 24 24"><path d="M12 2a7 7 0 0 0-7 7c0 5 7 13 7 13s7-8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z"/></svg>',
    gps: '<svg viewBox="0 0 24 24"><path d="M11 1h2v3.1A8 8 0 0 1 19.9 11H23v2h-3.1A8 8 0 0 1 13 19.9V23h-2v-3.1A8 8 0 0 1 4.1 13H1v-2h3.1A8 8 0 0 1 11 4.1zm1 5a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm0 3a3 3 0 1 1 0 6 3 3 0 0 1 0-6z"/></svg>',
    book: '<svg viewBox="0 0 24 24"><path d="M3 4h6a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H3zm18 0h-6a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h7z"/></svg>',
    trash: '<svg viewBox="0 0 24 24"><path d="M9 3h6l1 2h4v2H4V5h4zm-3 5h12l-1 13H7z"/></svg>',
    wand: '<svg viewBox="0 0 24 24"><path d="m3 19 12-12 2 2L5 21zM16 2l1 2 2 1-2 1-1 2-1-2-2-1 2-1zm4 7 .7 1.3L22 11l-1.3.7L20 13l-.7-1.3L18 11l1.3-.7z"/></svg>'
  };
  const DAYC = ['#e0472b', '#2470c9', '#2f8a4f', '#df8a1d', '#7b4fbf', '#0f9aa0', '#b8336a', '#6b7d1f', '#a0522d', '#3f51b5'];
  const dayCol = i => DAYC[i % DAYC.length];
  const SCORE = { 5: '必去', 4: '很推薦', 3: '值得一去', 2: '順路可停', 1: '有空再去' };

  /* ───────── 工具 ───────── */
  const rad = d => d * Math.PI / 180;
  function hav(a, b) {
    const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
    const x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
    return 12742 * Math.asin(Math.sqrt(x));
  }
  const est = km => { const road = km * 1.35 + 1; return { km: road, min: road / 68 * 60 + 3, est: true }; };
  const fmtMin = m => { m = Math.max(1, Math.round(m)); if (m < 60) return m + ' 分鐘'; const h = Math.floor(m / 60), r = m % 60; return h + ' 小時' + (r ? ` ${r} 分` : ''); };
  const fmtKm = k => k < 1 ? Math.round(k * 1000) + ' m' : (k < 10 ? k.toFixed(1) : Math.round(k).toLocaleString()) + ' km';
  const fmtHr = h => h < 1 ? Math.round(h * 60) + ' 分鐘' : (h % 1 ? h.toFixed(1) : h) + ' 小時';
  const stayTxt = s => isCamp(s) ? '過夜' : fmtHr(s.t);
  const stars = n => '★'.repeat(n) + '☆'.repeat(5 - n);
  const WD = '日一二三四五六';
  function parseDay(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
  function dayDate(t, i) { if (!t.start) return ''; const d = parseDay(t.start); d.setDate(d.getDate() + i); return `${d.getMonth() + 1}/${d.getDate()} 週${WD[d.getDay()]}`; }
  function todayIdx(t) {
    if (!t.start) return -1; const n = new Date(); n.setHours(0, 0, 0, 0);
    const i = Math.round((n - parseDay(t.start)) / 864e5); return i >= 0 && i < t.days.length ? i : -1;
  }
  const gLoc = s => s.q ? encodeURIComponent(s.q + ', New Zealand') : `${s.lat},${s.lng}`;
  const gNav = s => `https://www.google.com/maps/dir/?api=1&destination=${gLoc(s)}&travelmode=driving`;
  function gRoute(pts) {
    if (pts.length === 1) return gNav(pts[0]);
    const o = pts[0], d = pts[pts.length - 1], w = pts.slice(1, -1).slice(0, 9);
    return `https://www.google.com/maps/dir/?api=1&origin=${gLoc(o)}&destination=${gLoc(d)}${w.length ? '&waypoints=' + w.map(gLoc).join('%7C') : ''}&travelmode=driving`;
  }
  const wikiUrl = s => s.w ? 'https://en.wikipedia.org/wiki/' + encodeURIComponent(s.w.replace(/ /g, '_')) : '';
  const isMobile = () => window.matchMedia('(max-width: 860px)').matches;
  const catOf = s => CATS[s.c[0]] || CATS.custom;
  function nearestSpot(p, maxKm = 40, list = SPOTS) {
    let best = null, bd = 1e9; for (const s of list) { const d = hav(p, s); if (d < bd) { bd = d; best = s; } }
    return bd <= maxKm ? { s: best, d: bd } : null;
  }

  /* ───────── 行程資料 ───────── */
  const newDay = () => ({ id: uid(), t: '', stay: '', stops: [] });
  const newTrip = name => ({ id: 't' + uid(), name: name || '我的紐西蘭之旅', start: '', days: [newDay()] });
  function trip() {
    let t = st.trips.find(x => x.id === st.cur);
    if (!t) { if (!st.trips.length) st.trips.push(newTrip()); t = st.trips[0]; st.cur = t.id; }
    // 清理已不存在的景點
    t.days.forEach(d => { d.stops = d.stops.filter(x => BY[x.sid]); });
    if (st.activeDay >= t.days.length) st.activeDay = Math.max(0, t.days.length - 1);
    return t;
  }
  const saveTrips = () => { store.set(K.trips, st.trips); store.set(K.cur, st.cur); };
  const hist = [];
  function snap() { hist.push(JSON.stringify({ trips: st.trips, cur: st.cur })); if (hist.length > 40) hist.shift(); }
  function undo() {
    const s = hist.pop(); if (!s) return toast('沒有可以復原的動作');
    const o = JSON.parse(s); st.trips = o.trips; st.cur = o.cur; saveTrips(); refreshAll(); toast('已復原');
  }
  function mutate(fn, msg) { snap(); fn(trip()); saveTrips(); refreshAll(); if (msg) toast(msg, '復原', undo); }
  function tripIndex() {
    const m = new Map(); trip().days.forEach((d, di) => d.stops.forEach((x, i) => { if (!m.has(x.sid)) m.set(x.sid, []); m.get(x.sid).push({ d: di, i }); }));
    return m;
  }
  function dayPts(t, di) {
    const prev = di > 0 ? [...t.days.slice(0, di)].reverse().find(d => d.stops.length) : null;
    const pts = t.days[di].stops.map(x => BY[x.sid]);
    const from = prev ? BY[prev.stops[prev.stops.length - 1].sid] : null;
    return { from, pts, all: from ? [from, ...pts] : pts };
  }

  /* ───────── 路線計算（OSRM，離線時用估算） ───────── */
  const routeCache = store.get(K.route, {});
  const routeFail = {}, routeBusy = new Set();
  const rKey = pts => pts.map(p => p.lat.toFixed(4) + ',' + p.lng.toFixed(4)).join(';');
  let routeTimer;
  function routeFor(pts) {
    if (pts.length < 2) return null;
    const k = rKey(pts);
    if (routeCache[k]) return routeCache[k];
    if (st.ui.osrm && !routeBusy.has(k) && !(routeFail[k] > Date.now()) && navigator.onLine !== false) {
      routeBusy.add(k);
      fetch(`https://router.project-osrm.org/route/v1/driving/${pts.map(p => p.lng + ',' + p.lat).join(';')}?overview=simplified&geometries=geojson`)
        .then(r => r.json()).then(r => {
          if (r.code !== 'Ok') throw new Error(r.code);
          const ro = r.routes[0];
          routeCache[k] = { legs: ro.legs.map(l => ({ km: l.distance / 1000, min: l.duration / 60 })), geo: ro.geometry.coordinates.map(([x, y]) => [+y.toFixed(5), +x.toFixed(5)]) };
          const keys = Object.keys(routeCache); if (keys.length > 80) delete routeCache[keys[0]];
          store.set(K.route, routeCache);
          clearTimeout(routeTimer); routeTimer = setTimeout(() => { drawTrip(); if (st.tab === 'trip') renderTrip(true); else if (st.tab === 'near') renderNear(); }, 120);
        }).catch(() => { routeFail[k] = Date.now() + 60000; }).finally(() => routeBusy.delete(k));
    }
    return null;
  }
  function legsFor(pts) {
    const r = routeFor(pts);
    return pts.slice(1).map((p, i) => r && r.legs[i] ? r.legs[i] : est(hav(pts[i], p)));
  }

  /* ───────── 照片（維基百科 / Wikimedia Commons） ───────── */
  const imgCache = store.get(K.img, {});
  const imgWait = new Map(); let imgQ = [], imgT;
  function getImg(id) {
    const s = BY[id];
    if (!s || !s.w) return Promise.resolve(null);
    if (imgCache[id]) return Promise.resolve(imgCache[id].none ? null : imgCache[id]);
    if (imgWait.has(id)) return imgWait.get(id).p;
    let res; const p = new Promise(r => { res = r; });
    imgWait.set(id, { p, res }); imgQ.push(id); clearTimeout(imgT); imgT = setTimeout(flushImg, 40);
    return p;
  }
  async function flushImg() {
    const ids = imgQ.splice(0, 40); if (imgQ.length) imgT = setTimeout(flushImg, 40);
    if (!ids.length) return;
    const titles = [...new Set(ids.map(id => BY[id].w))];
    const done = (id, v) => { const w = imgWait.get(id); imgWait.delete(id); w && w.res(v); };
    try {
      const u = 'https://en.wikipedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', redirects: '1', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '330', titles: titles.join('|') });
      const r = await (await fetch(u)).json();
      const map = {}; (r.query.normalized || []).concat(r.query.redirects || []).forEach(n => { map[n.from] = n.to; });
      const pages = {}; Object.values(r.query.pages || {}).forEach(p => { pages[p.title] = p; });
      for (const id of ids) {
        let t = BY[id].w; t = map[t] || t; t = map[t] || t;
        const p = pages[t];
        const th = p && p.thumbnail && p.thumbnail.source;
        imgCache[id] = th ? { th } : { none: 1 };
        done(id, th ? imgCache[id] : null);
      }
      store.set(K.img, imgCache);
    } catch { ids.forEach(id => done(id, null)); }
  }
  const bigImg = u => u.replace(/\/\d+px-/, '/960px-');
  let io;
  function lazyImgs(root) {
    if (!io) io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) return; const el = e.target; io.unobserve(el);
      getImg(el.dataset.img).then(v => { if (v) { el.style.backgroundImage = `url("${v.th}")`; el.classList.add('loaded'); } });
    }), { rootMargin: '200px' });
    $$('[data-img]', root).forEach(el => io.observe(el));
  }
  const ph = (s, cls = '') => `<div class="ph ${cls}" data-img="${esc(s.id)}" style="--c:${catOf(s).col}"><span class="pcat"><svg viewBox="0 0 24 24">${ICON[s.c[0]] || ICON.custom}</svg></span></div>`;

  /* ───────── 地圖 ───────── */
  const map = L.map('map', { zoomControl: false }).setView([-41.4, 172.8], 5);
  const bases = {
    '街道地圖': L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> 貢獻者' }),
    '地形圖': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles &copy; Esri, HERE, Garmin, &copy; OpenStreetMap' }),
    '登山等高線': L.tileLayer('https://{s}.tile.opentopomap.org/{z}/{x}/{y}.png', { subdomains: 'abc', maxZoom: 17, attribution: '&copy; OpenStreetMap, SRTM | &copy; OpenTopoMap (CC-BY-SA)' }),
    '衛星影像': L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics' })
  };
  const baseName = store.get('nz.base.v1', '街道地圖');
  (bases[baseName] || bases['街道地圖']).addTo(map);
  map.on('baselayerchange', e => store.set('nz.base.v1', e.name));
  L.control.zoom({ position: 'topright', zoomInTitle: '放大', zoomOutTitle: '縮小' }).addTo(map);
  L.control.layers(bases, null, { position: 'topright' }).addTo(map);
  const LocCtl = L.Control.extend({
    options: { position: 'topright' },
    onAdd() {
      const d = L.DomUtil.create('div', 'leaflet-bar leaflet-control locbtn');
      d.innerHTML = `<a href="#" role="button" title="我的位置" aria-label="我的位置">${SV.gps}</a>`;
      L.DomEvent.on(d, 'click', e => { L.DomEvent.stop(e); locate(true); });
      L.DomEvent.disableClickPropagation(d); return d;
    }
  });
  new LocCtl().addTo(map);
  map.attributionControl.setPrefix('<a href="https://leafletjs.com">Leaflet</a>');

  const spotLayer = L.layerGroup().addTo(map);
  const tripLayer = L.layerGroup().addTo(map);
  const meLayer = L.layerGroup().addTo(map);
  const markers = {};

  function spotIcon(s, sel) {
    const big = s.s >= 5, z = big ? 34 : (s.s >= 4 ? 30 : 26);
    return L.divIcon({ className: 'mkw', iconSize: [z, z], iconAnchor: [z / 2, z / 2],
      html: `<div class="mk${big ? ' must' : ''}${sel ? ' sel' : ''}" style="--c:${catOf(s).col}"><svg viewBox="0 0 24 24">${ICON[s.c[0]] || ICON.custom}</svg></div>` });
  }
  function markerFor(s) {
    if (markers[s.id]) return markers[s.id];
    const m = L.marker([s.lat, s.lng], { icon: spotIcon(s, false), riseOnHover: true, zIndexOffset: s.s * 100, keyboard: true, title: s.n });
    m.bindTooltip(s.n, { direction: 'top', offset: [0, -14], className: 'tt' });
    m.on('click', () => openDetail(s.id));
    m._sel = false; markers[s.id] = m; return m;
  }
  const lod = s => s.custom ? 0 : s.s >= 5 ? 0 : s.s === 4 ? 7 : s.s === 3 ? 8 : 9;
  function refreshMarkers() {
    const z = map.getZoom(), f = st.f;
    const filtering = f.q || f.cat !== 'all' || f.region !== 'all' || f.must || f.island !== 'all';
    const pass = new Set(filtered(false).map(s => s.id));
    const inT = tripIndex();
    for (const s of ALL) {
      const m = markerFor(s);
      const sel = st.detail === s.id;
      if (m._sel !== sel) { m.setIcon(spotIcon(s, sel)); m._sel = sel; m.setZIndexOffset(sel ? 5000 : s.s * 100); }
      const show = sel || (!inT.has(s.id) && pass.has(s.id) && (filtering || z >= lod(s)));
      if (show && !spotLayer.hasLayer(m)) spotLayer.addLayer(m);
      else if (!show && spotLayer.hasLayer(m)) spotLayer.removeLayer(m);
    }
    for (const id in markers) if (!BY[id]) { spotLayer.removeLayer(markers[id]); delete markers[id]; }
  }
  map.on('zoomend', refreshMarkers);
  map.on('moveend', () => { if (st.f.inView && st.tab === 'explore') renderExploreList(); });

  function drawTrip() {
    tripLayer.clearLayers();
    const t = trip(); const focus = st.tab === 'trip';
    t.days.forEach((d, di) => {
      const { all } = dayPts(t, di);
      const dim = focus && di !== st.activeDay;
      const col = dayCol(di);
      if (all.length >= 2) {
        const r = routeFor(all);
        const line = r ? r.geo : all.map(p => [p.lat, p.lng]);
        L.polyline(line, { color: '#fff', weight: dim ? 5 : 8, opacity: dim ? .4 : .9, interactive: false }).addTo(tripLayer);
        L.polyline(line, { color: col, weight: dim ? 3 : 5, opacity: dim ? .45 : .95, dashArray: r ? null : '8 8', interactive: false }).addTo(tripLayer);
      }
      d.stops.forEach((x, i) => {
        const s = BY[x.sid];
        const m = L.marker([s.lat, s.lng], {
          icon: L.divIcon({ className: 'mkw', iconSize: [28, 28], iconAnchor: [14, 14], html: `<div class="tmk${x.done ? ' done' : ''}${dim ? ' dim' : ''}" style="--dc:${col}">${x.done ? '✓' : i + 1}</div>` }),
          zIndexOffset: dim ? 2000 : 4000, title: s.n
        });
        m.bindTooltip(`第 ${di + 1} 天 · ${i + 1}. ${esc(s.n)}`, { direction: 'top', offset: [0, -14], className: 'tt' });
        m.on('click', () => { st.activeDay = di; openDetail(s.id, { fly: false }); });
        m.addTo(tripLayer);
      });
    });
  }

  let meMk, meCirc;
  function drawMe() {
    meLayer.clearLayers(); if (!st.me) return;
    const ll = [st.me.lat, st.me.lng];
    if (st.me.acc && st.me.src === 'gps') meCirc = L.circle(ll, { radius: st.me.acc, color: '#3d8bff', weight: 1, fillOpacity: .1, interactive: false }).addTo(meLayer);
    meMk = L.marker(ll, { icon: L.divIcon({ className: 'mkw', iconSize: [18, 18], iconAnchor: [9, 9], html: '<div class="me"></div>' }), zIndexOffset: 9000, title: '我的位置' }).addTo(meLayer);
    meMk.bindTooltip(st.me.src === 'gps' ? '我的位置' : '我設定的位置', { className: 'tt' });
    $$('.locbtn').forEach(b => b.classList.toggle('on', st.watchId != null));
  }

  function visRect() {
    const sz = map.getSize();
    if (!isMobile()) return { x: 0, y: 0, w: sz.x, h: sz.y };
    const p = $('#panel'); const vis = Math.min(sheetVis(), p.offsetHeight);
    return { x: 0, y: 0, w: sz.x, h: Math.max(140, sz.y - vis) };
  }
  function flyTo(ll, z) {
    z = z ?? map.getZoom(); const r = visRect(), sz = map.getSize();
    const off = L.point(r.x + r.w / 2 - sz.x / 2, r.y + r.h / 2 - sz.y / 2);
    const c = map.unproject(map.project(L.latLng(ll), z).subtract(off), z);
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    reduce ? map.setView(c, z) : map.flyTo(c, z, { duration: .7 });
  }
  function fitPts(pts, maxZoom = 11) {
    if (!pts.length) return;
    if (pts.length === 1) return flyTo([pts[0].lat, pts[0].lng], Math.max(map.getZoom(), 10));
    const sz = map.getSize(), r = visRect();
    map.fitBounds(L.latLngBounds(pts.map(p => [p.lat, p.lng])), { paddingTopLeft: [40, 40], paddingBottomRight: [60, sz.y - r.h + 40], maxZoom });
  }

  map.on('click', e => {
    if (st.mapMode === 'pickMe') { setMapMode(null); setMe({ lat: e.latlng.lat, lng: e.latlng.lng, src: 'manual' }, false); switchTab('near'); }
    else if (st.mapMode === 'addPlace') { setMapMode(null); addCustomAt(e.latlng); }
  });
  map.on('contextmenu', e => {
    const div = document.createElement('div'); div.className = 'ctxpop';
    const near = nearestSpot(e.latlng, 30);
    div.innerHTML = `<b>${near ? '靠近 ' + esc(near.s.n) : esc(e.latlng.lat.toFixed(4) + ', ' + e.latlng.lng.toFixed(4))}</b>
      <div class="btns"><button class="btn sm" data-a="me" type="button">設為我目前的位置</button><button class="btn sm" data-a="add" type="button">在這裡新增自訂地點</button></div>`;
    const pop = L.popup({ closeButton: true }).setLatLng(e.latlng).setContent(div).openOn(map);
    div.addEventListener('click', ev => {
      const a = ev.target.closest('[data-a]'); if (!a) return; map.closePopup(pop);
      if (a.dataset.a === 'me') { setMe({ lat: e.latlng.lat, lng: e.latlng.lng, src: 'manual' }, false); switchTab('near'); }
      else addCustomAt(e.latlng);
    });
  });
  function setMapMode(m, text) {
    st.mapMode = m; $('#mapbar').hidden = !m; if (text) $('#mapbarText').textContent = text;
    $('#map').style.cursor = m ? 'crosshair' : '';
    if (m && isMobile()) setSheet('peek');
  }
  $('#mapbarCancel').onclick = () => setMapMode(null);

  /* ───────── 手機底部抽屜 ───────── */
  const panel = $('#panel');
  let sheetState = 'half';
  const sheetH = s => s === 'peek' ? 132 : s === 'half' ? Math.round(window.innerHeight * .5) : panel.offsetHeight;
  const sheetVis = () => sheetH(sheetState);
  function setSheet(s) { sheetState = s; panel.style.setProperty('--sh', sheetH(s) + 'px'); }
  (() => {
    const g = $('#grab'); let y0 = 0, h0 = 0, moved = false, on = false;
    g.addEventListener('pointerdown', e => { on = true; moved = false; y0 = e.clientY; h0 = sheetH(sheetState); panel.classList.add('dragging'); g.setPointerCapture(e.pointerId); });
    g.addEventListener('pointermove', e => {
      if (!on) return; const dy = e.clientY - y0; if (Math.abs(dy) > 4) moved = true;
      panel.style.setProperty('--sh', Math.max(90, Math.min(panel.offsetHeight, h0 - dy)) + 'px');
    });
    const end = e => {
      if (!on) return; on = false; panel.classList.remove('dragging');
      if (!moved) return setSheet(sheetState === 'peek' ? 'half' : sheetState === 'half' ? 'full' : 'half');
      const cur = h0 - (e.clientY - y0);
      const opts = ['peek', 'half', 'full'].map(s => [s, Math.abs(sheetH(s) - cur)]).sort((a, b) => a[1] - b[1]);
      setSheet(opts[0][0]);
    };
    g.addEventListener('pointerup', end); g.addEventListener('pointercancel', end);
    panel.addEventListener('click', () => { if (isMobile() && sheetState === 'peek') setSheet('half'); }, true);
    window.addEventListener('resize', () => setSheet(sheetState));
    setSheet('half');
  })();

  /* ───────── 對話框與提示 ───────── */
  function modal(title, html, onMount) {
    const m = $('#modal');
    m.innerHTML = `<div class="mbox"><header><h3>${esc(title)}</h3><button class="ibtn" data-close type="button" aria-label="關閉">✕</button></header><div class="mbody">${html}</div></div>`;
    m.hidden = false;
    m.onclick = e => { if (e.target === m || e.target.closest('[data-close]')) closeModal(); };
    if (onMount) onMount($('.mbody', m));
    const f = $('input,button.opt,button.btn', $('.mbody', m)); f && f.focus({ preventScroll: true });
  }
  function closeModal() { const m = $('#modal'); m.hidden = true; m.innerHTML = ''; }
  function ask(title, label, val, cb) {
    modal(title, `<form id="askf" class="mbody" style="padding:0"><label>${esc(label)}<input type="text" id="askv" value="${esc(val)}" style="width:100%;margin-top:6px" maxlength="60" required></label>
      <div class="btns"><button class="btn pri" type="submit">確定</button><button class="btn" type="button" data-close>取消</button></div></form>`, b => {
      $('#askf', b).onsubmit = e => { e.preventDefault(); const v = $('#askv', b).value.trim(); closeModal(); if (v) cb(v); };
      setTimeout(() => $('#askv', b).select(), 30);
    });
  }
  function confirmBox(title, msg, ok, cb, danger) {
    modal(title, `<p style="margin:0">${esc(msg)}</p><div class="btns"><button class="btn ${danger ? 'red' : 'pri'}" id="cfok" type="button">${esc(ok)}</button><button class="btn" type="button" data-close>取消</button></div>`,
      b => { $('#cfok', b).onclick = () => { closeModal(); cb(); }; });
  }
  let toastT;
  function toast(msg, act, fn) {
    const t = $('#toast');
    t.innerHTML = `<span>${esc(msg)}</span>${act ? `<button type="button">${esc(act)}</button>` : ''}`;
    t.hidden = false;
    if (act) $('button', t).onclick = () => { t.hidden = true; fn(); };
    clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, act ? 5500 : 2600);
  }
  async function copy(text, okMsg) {
    try { await navigator.clipboard.writeText(text); toast(okMsg || '已複製'); }
    catch { modal('請手動複製', `<textarea rows="10" readonly>${esc(text)}</textarea>`, b => { const ta = $('textarea', b); ta.focus(); ta.select(); }); }
  }

  /* ───────── 分頁 ───────── */
  function switchTab(tab) {
    st.tab = tab;
    $$('#nav button').forEach(b => b.classList.toggle('on', b.dataset.tab === tab));
    $$('.view').forEach(v => { v.hidden = v.dataset.view !== tab; });
    closeDetail(true);
    renderView();
    drawTrip();
    if (isMobile() && sheetState === 'peek') setSheet('half');
  }
  function renderView() {
    if (st.tab === 'explore') renderExploreList();
    else if (st.tab === 'near') renderNear();
    else if (st.tab === 'trip') renderTrip();
    else renderInfo();
  }
  function refreshAll() {
    trip(); renderView(); refreshMarkers(); drawTrip(); updateBadge();
    if (st.detail && !$('#detail').hidden) renderDetailActions();
  }
  function updateBadge() {
    const n = trip().days.reduce((a, d) => a + d.stops.length, 0);
    const b = $('#tripBadge'); b.hidden = !n; b.textContent = n;
  }
  $('#nav').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) switchTab(b.dataset.tab); });

  /* ───────── 探索 ───────── */
  function filtered(useView = true) {
    const f = st.f, q = f.q.trim().toLowerCase();
    const b = useView && f.inView ? map.getBounds() : null;
    return ALL.filter(s => (f.island === 'all' || (REGIONS[s.r] && REGIONS[s.r].i === f.island))
      && (f.region === 'all' || s.r === f.region)
      && (f.cat === 'all' || s.c.includes(f.cat))
      && (!f.must || s.s >= 5)
      && (!b || b.contains([s.lat, s.lng]))
      && (!q || [s.n, s.en, REGIONS[s.r] ? REGIONS[s.r].n : '', s.d, (s.h || []).join(' '), s.c.map(c => CATS[c].n).join(' ')].join(' ').toLowerCase().includes(q)));
  }
  const regionOrder = Object.keys(REGIONS);
  function sorted(list) {
    const ref = st.me;
    if (st.f.sort === 'near' && ref) return list.map(s => [s, hav(ref, s)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
    if (st.f.sort === 'region') return list.slice().sort((a, b) => regionOrder.indexOf(a.r) - regionOrder.indexOf(b.r) || b.s - a.s);
    return list.slice().sort((a, b) => b.s - a.s || regionOrder.indexOf(a.r) - regionOrder.indexOf(b.r));
  }
  function card(s, extra = '') {
    const inT = tripIndex().get(s.id);
    const dist = st.me ? `<span>距你直線 ${fmtKm(hav(st.me, s))}</span>` : '';
    return `<article class="card" data-open="${esc(s.id)}">
      ${ph(s)}
      <div><h3>${esc(s.n)}${s.s >= 5 ? '<span class="badge must">必去</span>' : ''}${inT ? `<span class="badge in">第 ${inT[0].d + 1} 天</span>` : ''}</h3>
        <div class="meta"><span class="stars" aria-label="推薦度 ${s.s}">${stars(s.s)}</span><span>${esc(REGIONS[s.r] ? REGIONS[s.r].n : '')}</span><span>· ${stayTxt(s)}</span>${dist}${extra}</div>
        <p class="snip">${esc(s.d)}</p></div>
      <button class="addb${inT ? ' in' : ''}" data-add="${esc(s.id)}" type="button" aria-label="加入行程" title="加入行程">${inT ? '✓' : '+'}</button>
    </article>`;
  }
  function renderExploreList() {
    const list = sorted(filtered());
    $('#exploreCount').innerHTML = `共 <b>${list.length}</b> 個景點${st.f.sort === 'near' && !st.me ? ' · <a href="#" data-act="locate">先定位才能依距離排序</a>' : ''}`;
    $('#exploreList').innerHTML = list.length ? list.map(s => card(s)).join('')
      : `<div class="empty"><h3>找不到符合的景點</h3><p>試試其他關鍵字，或清除篩選條件。</p><div class="btns"><button class="btn" data-act="clearf" type="button">清除篩選</button></div></div>`;
    lazyImgs($('#exploreList'));
    refreshMarkers();
  }
  function initExplore() {
    const chips = [['all', '全部', '#0e2f3d'], ...Object.entries(CATS).filter(([k]) => k !== 'custom').map(([k, v]) => [k, v.n, v.col])];
    $('#catChips').innerHTML = chips.map(([k, n, c]) => `<button class="chip${k === 'all' ? ' on' : ''}" data-cat="${k}" style="--c:${c}" type="button">${k !== 'all' ? '<i></i>' : ''}${n}</button>`).join('');
    fillRegions();
    let qt;
    $('#q').addEventListener('input', e => { clearTimeout(qt); qt = setTimeout(() => { st.f.q = e.target.value; renderExploreList(); }, 150); });
    $('#islandSeg').addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return;
      st.f.island = b.dataset.v; st.f.region = 'all';
      $$('#islandSeg button').forEach(x => x.classList.toggle('on', x === b)); fillRegions(); renderExploreList();
      if (b.dataset.v !== 'all') fitPts(filtered(false), 7); else map.flyTo([-41.4, 172.8], 5);
    });
    $('#regionSel').addEventListener('change', e => { st.f.region = e.target.value; renderExploreList(); if (st.f.region !== 'all') fitPts(filtered(false), 10); });
    $('#catChips').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      st.f.cat = b.dataset.cat; $$('#catChips .chip').forEach(x => x.classList.toggle('on', x === b)); renderExploreList();
    });
    $('#mustOnly').addEventListener('change', e => { st.f.must = e.target.checked; renderExploreList(); });
    $('#inView').addEventListener('change', e => { st.f.inView = e.target.checked; renderExploreList(); });
    $('#sortSel').addEventListener('change', e => { st.f.sort = e.target.value; if (e.target.value === 'near' && !st.me) locate(false); renderExploreList(); });
  }
  function fillRegions() {
    const opts = Object.entries(REGIONS).filter(([, r]) => st.f.island === 'all' || r.i === st.f.island);
    $('#regionSel').innerHTML = `<option value="all">所有地區</option>` + opts.map(([k, r]) => `<option value="${k}"${st.f.region === k ? ' selected' : ''}>${r.i === 'N' ? '北島' : '南島'} · ${r.n}</option>`).join('');
  }
  function clearFilters() {
    Object.assign(st.f, { q: '', island: 'all', region: 'all', cat: 'all', must: false, inView: false });
    $('#q').value = ''; $('#mustOnly').checked = false; $('#inView').checked = false;
    $$('#islandSeg button').forEach(x => x.classList.toggle('on', x.dataset.v === 'all'));
    $$('#catChips .chip').forEach(x => x.classList.toggle('on', x.dataset.cat === 'all'));
    fillRegions(); renderExploreList();
  }

  /* ───────── 加入行程 ───────── */
  function bestInsert(t, di, s) {
    const { from, pts } = dayPts(t, di);
    if (!pts.length) return 0;
    const lastCamp = isCamp(pts[pts.length - 1]);
    if (isCamp(s)) return lastCamp ? pts.length - 1 : pts.length;
    const end = lastCamp ? pts.length - 1 : pts.length;
    let best = end, bc = 1e9;
    for (let i = 0; i <= end; i++) {
      const a = i === 0 ? from : pts[i - 1], b = pts[i];
      const c = (a ? hav(a, s) : 0) + (b ? hav(s, b) : 0) - (a && b ? hav(a, b) : 0);
      if (c < bc - 0.01) { bc = c; best = i; }
    }
    return best;
  }
  function addTo(di, sid) {
    const s = BY[sid]; let pos = 0;
    mutate(t => {
      if (di >= t.days.length) { t.days.push(newDay()); di = t.days.length - 1; }
      pos = bestInsert(t, di, s);
      const ds = t.days[di].stops;
      if (isCamp(s) && ds.length && isCamp(BY[ds[ds.length - 1].sid])) ds.splice(pos, 1, { sid, done: false, note: '' });
      else ds.splice(pos, 0, { sid, done: false, note: '' });
    }, `已加入第 ${di + 1} 天第 ${pos + 1} 站：${s.n}`);
    st.activeDay = di;
  }
  function addFlow(sid) {
    const t = trip(), s = BY[sid];
    if (t.days.length === 1 && !t.days[0].stops.length) return addTo(0, sid);
    const where = tripIndex().get(sid) || [];
    const rows = t.days.map((d, i) => {
      const pts = d.stops.map(x => BY[x.sid]);
      const near = pts.length ? Math.min(...pts.map(p => hav(p, s))) : null;
      const names = pts.slice(0, 3).map(p => p.n).join('、') + (pts.length > 3 ? '…' : '');
      return `<button class="opt${i === st.activeDay ? ' cur' : ''}" data-day="${i}" type="button"><span class="dn" style="--dc:${dayCol(i)}">第 ${i + 1} 天</span>
        <div><b>${esc(d.t || names || '尚未安排')}</b><small>${esc(dayDate(t, i))}${near != null ? ` · 離這天景點直線約 ${fmtKm(near)}` : ''}${where.some(w => w.d === i) ? ' · 已在這天' : ''}</small></div></button>`;
    }).join('');
    modal(`把「${s.n}」加入哪一天？`, `${rows}<button class="opt" data-day="${t.days.length}" type="button"><span class="dn" style="--dc:#5d6e77">＋</span><div><b>新增第 ${t.days.length + 1} 天</b><small>放在新的一天</small></div></button>
      <p class="muted" style="margin:0;font-size:12.5px">會自動插入這天最順路的位置，之後可以拖拉調整順序。</p>`, b => {
      b.addEventListener('click', e => { const o = e.target.closest('[data-day]'); if (!o) return; closeModal(); addTo(+o.dataset.day, sid); });
    });
  }

  /* ───────── 景點介紹 ───────── */
  function openDetail(id, { fly = true, push = true } = {}) {
    const s = BY[id]; if (!s) return;
    st.detail = id;
    const d = $('#detail'); d.hidden = false;
    const c = catOf(s);
    const tags = s.c.map(k => `<span class="badge" style="background:${CATS[k].col};color:#fff">${CATS[k].n}</span>`).join('');
    const dist = st.me ? '直線 ' + fmtKm(hav(st.me, s)) : '';
    d.innerHTML = `<div class="dtop"><button class="ibtn" data-act="back" type="button" aria-label="返回">${SV.back}</button><b>${esc(s.n)}</b>
        ${s.custom ? `<button class="ibtn" data-act="delcustom" type="button" aria-label="刪除自訂地點">${SV.trash}</button>` : ''}</div>
      <div class="dscroll">
        <div class="gal" style="--c:${c.col}"><div class="gtrack" id="gtrack"><figure><div class="noimg"><svg viewBox="0 0 24 24">${ICON[s.c[0]] || ICON.custom}</svg></div></figure></div>
          <button class="gnav p" data-g="-1" type="button" aria-label="上一張" hidden>‹</button><button class="gnav n" data-g="1" type="button" aria-label="下一張" hidden>›</button>
          <span class="gcount" id="gcount" hidden></span></div>
        <div class="db">
          <div><h2>${esc(s.n)}</h2><p class="en" style="margin:4px 0 0">${esc(s.en)}${REGIONS[s.r] ? ' · ' + esc(REGIONS[s.r].n) : ''}</p></div>
          <div class="btns" style="gap:6px">${s.s >= 5 ? '<span class="badge must">必去景點</span>' : `<span class="badge">${SCORE[s.s] || ''}</span>`}<span class="stars" style="font-size:15px">${stars(s.s)}</span>${s.book ? '<span class="badge book">建議提前預約</span>' : ''}${tags}</div>
          <div class="facts">
            <div class="fact"><small>${isCamp(s) ? '類型' : '建議停留'}</small><b>${isCamp(s) ? '過夜營地' : fmtHr(s.t)}</b></div>
            ${s.best ? `<div class="fact"><small>最佳時節</small><b>${esc(s.best)}</b></div>` : ''}
            ${s.fee ? `<div class="fact"><small>費用</small><b>${{ free: '免費', paid: '需付費', mixed: '免費＋付費活動' }[s.fee] || ''}</b></div>` : ''}
            ${dist ? `<div class="fact"><small>距離你</small><b>${dist}</b></div>` : ''}
          </div>
          <div class="btns" id="dact"></div>
          <p class="desc">${esc(s.d)}</p>
          ${s.h && s.h.length ? `<div class="sec"><h3>${isCamp(s) ? '設施' : '亮點'}</h3><ul class="hl">${s.h.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>` : ''}
          ${s.tip ? `<div class="tip"><b>小提醒</b>${esc(s.tip)}</div>` : ''}
          <div class="sec"><h3>天氣預報</h3><div id="wx" class="muted">載入中…</div></div>
          <div class="sec"><h3>附近還有</h3><div class="along" style="margin:0" id="nearby"></div></div>
          ${s.w ? `<p class="src">照片與資料來源：<a href="${wikiUrl(s)}" target="_blank" rel="noopener">Wikipedia</a> / Wikimedia Commons（依各作者授權）</p>` : ''}
        </div></div>`;
    renderDetailActions();
    const nb = SPOTS.filter(x => x.id !== s.id).map(x => [x, hav(s, x)]).sort((a, b) => a[1] - b[1]).slice(0, 8);
    $('#nearby').innerHTML = nb.map(([x, km]) => `<div class="mini" data-open="${esc(x.id)}">${ph(x)}<div class="t"><b>${esc(x.n)}</b><span class="muted">直線 ${fmtKm(km)} · ${stars(x.s)}</span></div></div>`).join('');
    lazyImgs($('#nearby'));
    loadGallery(s); loadWeather(s);
    $('.dscroll', d).scrollTop = 0;
    if (isMobile() && sheetState === 'peek') setSheet('half');
    if (fly) flyTo([s.lat, s.lng], Math.max(map.getZoom(), s.s >= 5 ? 9 : 10));
    refreshMarkers();
    if (push && location.hash !== '#s-' + id) history.pushState({ d: id }, '', '#s-' + id);
  }
  function renderDetailActions() {
    const s = BY[st.detail]; if (!s || !$('#dact')) return;
    const inT = tripIndex().get(s.id);
    $('#dact').innerHTML = `
      <button class="btn ${inT ? '' : 'pri'}" data-add="${esc(s.id)}" type="button">${SV.plus}${inT ? `已在第 ${inT.map(x => x.d + 1).join('、')} 天，再加一次` : '加入行程'}</button>
      <a class="btn dark" href="${gNav(s)}" target="_blank" rel="noopener">${SV.nav}導航前往</a>
      <button class="btn ghost" data-act="hereis" type="button">${SV.pin}我在這裡</button>
      ${s.w ? `<a class="btn ghost" href="${wikiUrl(s)}" target="_blank" rel="noopener">${SV.book}維基百科</a>` : ''}`;
  }
  function closeDetail(silent) {
    if ($('#detail').hidden) return;
    $('#detail').hidden = true; st.detail = null; refreshMarkers();
    if (!silent && location.hash.startsWith('#s-')) history.back();
    else if (location.hash.startsWith('#s-')) history.replaceState(null, '', location.pathname + location.search);
  }
  window.addEventListener('popstate', () => {
    const m = location.hash.match(/^#s-(.+)$/);
    if (m && BY[decodeURIComponent(m[1])]) openDetail(decodeURIComponent(m[1]), { push: false });
    else if (!$('#detail').hidden) { $('#detail').hidden = true; st.detail = null; refreshMarkers(); }
  });

  const galCache = {};
  async function loadGallery(s) {
    const id = s.id, tr = () => st.detail === id ? $('#gtrack') : null;
    const imgs = [];
    const main = await getImg(id);
    if (main) imgs.push({ src: bigImg(main.th), fb: main.th, href: wikiUrl(s) });
    if (imgs.length && tr()) paintGal(imgs);
    if (!s.en || s.custom) return;
    try {
      if (!galCache[id]) {
        const u = 'https://commons.wikimedia.org/w/api.php?' + new URLSearchParams({ action: 'query', format: 'json', origin: '*', generator: 'search', gsrnamespace: '6', gsrlimit: '12', gsrsearch: `${s.en.split(' (')[0].replace(/[\/&]/g, ' ')} New Zealand filetype:bitmap`, prop: 'imageinfo', iiprop: 'url|mime', iiurlwidth: '960' });
        const r = await (await fetch(u)).json();
        galCache[id] = Object.values((r.query && r.query.pages) || {}).sort((a, b) => a.index - b.index)
          .map(p => p.imageinfo && p.imageinfo[0]).filter(i => i && /jpe?g|png|webp/.test(i.mime) && i.thumburl)
          .map(i => ({ src: i.thumburl, href: i.descriptionurl }));
      }
      const seen = new Set(imgs.map(i => (i.src.match(/\/([^/]+)\/\d+px-/) || [])[1]));
      galCache[id].forEach(i => { const k = (i.src.match(/\/([^/]+)\/\d+px-/) || [])[1]; if (!seen.has(k)) { seen.add(k); imgs.push(i); } });
      if (tr() && imgs.length) paintGal(imgs.slice(0, 10));
    } catch { /* 離線時只顯示主圖 */ }
  }
  function paintGal(imgs) {
    const t = $('#gtrack'); if (!t) return;
    t.innerHTML = imgs.map((i, n) => `<figure><img src="${esc(i.src)}" ${i.fb ? `data-fb="${esc(i.fb)}"` : ''} alt="照片 ${n + 1}" loading="${n ? 'lazy' : 'eager'}" referrerpolicy="no-referrer">
      <a class="gcredit" href="${esc(i.href || '#')}" target="_blank" rel="noopener">Wikimedia</a></figure>`).join('');
    $$('img', t).forEach(im => im.addEventListener('error', () => { if (im.dataset.fb && im.src !== im.dataset.fb) im.src = im.dataset.fb; else im.closest('figure').remove(); }));
    const multi = imgs.length > 1;
    $$('.gnav').forEach(b => { b.hidden = !multi; });
    const cnt = $('#gcount'); cnt.hidden = !multi;
    const upd = () => { cnt.textContent = `${Math.round(t.scrollLeft / Math.max(1, t.clientWidth)) + 1} / ${t.children.length}`; };
    t.onscroll = upd; upd();
  }
  const WX = c => c === 0 ? '晴' : c <= 2 ? '晴時多雲' : c === 3 ? '陰' : c <= 48 ? '霧' : c <= 57 ? '毛毛雨' : c <= 67 ? '雨' : c <= 77 ? '雪' : c <= 82 ? '陣雨' : c <= 86 ? '陣雪' : '雷雨';
  async function loadWeather(s) {
    const id = s.id;
    try {
      const u = `https://api.open-meteo.com/v1/forecast?latitude=${s.lat}&longitude=${s.lng}&current=temperature_2m,weather_code,wind_speed_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=Pacific%2FAuckland&forecast_days=4`;
      const r = await (await fetch(u)).json();
      if (st.detail !== id || !$('#wx')) return;
      const dd = r.daily;
      $('#wx').className = '';
      $('#wx').innerHTML = `<div class="wxnow">現在 ${Math.round(r.current.temperature_2m)}°C · ${WX(r.current.weather_code)} · 風速 ${Math.round(r.current.wind_speed_10m)} km/h</div>
        <div class="wx">${dd.time.map((t, i) => { const dt = parseDay(t); return `<div><small>${i === 0 ? '今天' : i === 1 ? '明天' : '週' + WD[dt.getDay()]}</small><b>${WX(dd.weather_code[i])}</b>${Math.round(dd.temperature_2m_min[i])}–${Math.round(dd.temperature_2m_max[i])}°<br><span class="rain">降雨 ${dd.precipitation_probability_max[i] ?? '–'}%</span></div>`; }).join('')}</div>`;
    } catch { if (st.detail === id && $('#wx')) $('#wx').textContent = '目前離線，無法取得天氣。'; }
  }
  function gallery(dir) { const t = $('#gtrack'); if (t) t.scrollBy({ left: dir * t.clientWidth, behavior: 'smooth' }); }

  /* ───────── 定位 ───────── */
  function locate(fly) {
    if (!window.isSecureContext) return toast('定位需要以 HTTPS 開啟網站，可改用長按地圖設定位置');
    if (!navigator.geolocation) return toast('此裝置不支援定位');
    toast('定位中…');
    navigator.geolocation.getCurrentPosition(
      p => setMe({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, src: 'gps' }, fly !== false),
      e => toast(e.code === 1 ? '定位權限被拒絕，可改用「在地圖上選」' : '暫時無法取得位置，請稍後再試'),
      { enableHighAccuracy: true, timeout: 15000, maximumAge: 60000 });
  }
  function toggleWatch() {
    if (st.watchId != null) { navigator.geolocation.clearWatch(st.watchId); st.watchId = null; toast('已停止追蹤位置'); }
    else {
      if (!window.isSecureContext || !navigator.geolocation) return toast('此環境無法追蹤位置（需要 HTTPS）');
      st.watchId = navigator.geolocation.watchPosition(
        p => setMe({ lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, src: 'gps' }, false),
        () => toast('無法取得位置'), { enableHighAccuracy: true, maximumAge: 20000 });
      toast('開始追蹤：抵達景點時會提醒你打卡');
    }
    drawMe(); if (st.tab === 'near') renderNear();
  }
  function setMe(me, fly) {
    const moved = !st.me || hav(st.me, me) > 0.3;
    st.me = { ...me, t: Date.now() }; store.set(K.me, st.me); drawMe();
    if (fly) flyTo([me.lat, me.lng], Math.max(map.getZoom(), 10));
    if (moved) { if (st.tab === 'near') renderNear(); else if (st.tab === 'explore') renderExploreList(); }
    checkArrival();
  }
  function checkArrival() {
    if (!st.me || st.me.src !== 'gps') return;
    const n = nextStop(); if (!n) return;
    const key = n.d + ':' + n.i + ':' + n.spot.id;
    if (hav(st.me, n.spot) < 0.8 && st.arrivedAsk !== key) {
      st.arrivedAsk = key; toast(`你已抵達「${n.spot.n}」`, '標記完成', () => toggleDone(n.d, n.i));
    }
  }

  /* ───────── 附近・下一站 ───────── */
  function nextStop() {
    const t = trip(); const ti = todayIdx(t); let start = ti >= 0 ? ti : 0;
    if (ti < 0 && st.me) {
      // 沒設出發日：找離我最近、還沒完成的景點所在的那一天
      let bd = 1e9; t.days.forEach((d, di) => d.stops.forEach(x => { if (!x.done) { const k = hav(st.me, BY[x.sid]); if (k < bd) { bd = k; start = di; } } }));
    }
    for (let d = start; d < t.days.length; d++) {
      const i = t.days[d].stops.findIndex(x => !x.done);
      if (i >= 0) return { d, i, spot: BY[t.days[d].stops[i].sid] };
    }
    return null;
  }
  const tableCache = {};
  function tableFor(ref, cands, cb) {
    if (!cands.length) return {};
    const k = ref.lat.toFixed(2) + ',' + ref.lng.toFixed(2) + ':' + cands.length + cands[0].id + cands[cands.length - 1].id;
    const c = tableCache[k];
    if (c && c.ready) return c.data;
    if (c || !st.ui.osrm || navigator.onLine === false) return null;
    tableCache[k] = { ready: false };
    const pts = [ref, ...cands];
    fetch(`https://router.project-osrm.org/table/v1/driving/${pts.map(p => p.lng.toFixed(5) + ',' + p.lat.toFixed(5)).join(';')}?sources=0&annotations=duration,distance`)
      .then(r => r.json()).then(r => {
        if (r.code !== 'Ok') throw 0;
        const data = {};
        cands.forEach((s, j) => { const du = r.durations[0][j + 1], di = r.distances[0][j + 1]; if (du != null && di != null && di > 0) data[s.id] = { min: du / 60, km: di / 1000 }; });
        tableCache[k] = { ready: true, data };
        if (cb) cb(data); else if (st.tab === 'near') renderNear();
      }).catch(() => { setTimeout(() => { delete tableCache[k]; }, 60000); });
    return null;
  }
  function renderNear() {
    const v = $('#v-near'); const t = trip(); const me = st.me;
    const n = nextStop();
    let h = '';
    if (me) {
      const near = nearestSpot(me, 60);
      const ago = Math.round((Date.now() - (me.t || Date.now())) / 60000);
      h += `<div class="loc"><div class="where"><span class="dot"></span><div><b>${near ? '靠近 ' + esc(near.s.n) : '目前位置'}</b>
          <small>${me.src === 'gps' ? `GPS 定位${me.acc ? ' ±' + Math.round(me.acc) + ' m' : ''}` : '手動設定的位置'} · ${ago < 1 ? '剛剛' : ago < 60 ? ago + ' 分鐘前' : Math.round(ago / 60) + ' 小時前'}更新</small></div></div>
        <div class="btns"><button class="btn sm" data-act="locate" type="button">${SV.gps}重新定位</button><button class="btn sm${st.watchId != null ? ' on' : ''}" data-act="watch" type="button">${st.watchId != null ? '追蹤中' : '持續追蹤'}</button><button class="btn sm" data-act="pickme" type="button">${SV.pin}在地圖上選</button></div></div>`;
    } else {
      h += `<div class="empty"><h3>你現在在哪裡？</h3><p>開啟定位後，這裡會告訴你附近有哪些景點、開車多久，以及行程的下一站。</p>
        <div class="btns"><button class="btn pri" data-act="locate" type="button">${SV.gps}使用我的位置</button><button class="btn" data-act="pickme" type="button">${SV.pin}在地圖上選</button></div>
        <p style="font-size:12.5px;margin:12px 0 0">也可以在任何景點頁按「我在這裡」，或長按地圖設定位置。</p></div>`;
    }
    // 下一站
    if (n) {
      const ref = me ? { lat: +me.lat.toFixed(2), lng: +me.lng.toFixed(2) } : (n.i > 0 ? BY[t.days[n.d].stops[n.i - 1].sid] : null);
      const leg = ref ? (routeFor([ref, n.spot]) ? routeFor([ref, n.spot]).legs[0] : est(hav(ref, n.spot))) : null;
      h += `<div class="next"><div class="nh"><span>行程下一站 · 第 ${n.d + 1} 天第 ${n.i + 1} 站</span><span>${esc(dayDate(t, n.d))}</span></div>
        <div class="nb" data-open="${esc(n.spot.id)}">${ph(n.spot)}<div><h3>${esc(n.spot.n)}</h3>
          <div class="muted" style="font-size:13px">${leg ? `${me ? '從你這裡' : '從上一站'}約 <span class="time">${fmtMin(leg.min)}</span> · ${fmtKm(leg.km)}${leg.est ? '（估計）' : ''}` : ''}</div>
          <div class="muted" style="font-size:13px">建議停留 ${fmtHr(n.spot.t)}</div></div></div>
        <div class="btns"><a class="btn red" href="${gNav(n.spot)}" target="_blank" rel="noopener">${SV.nav}導航</a><button class="btn" data-act="done" data-d="${n.d}" data-i="${n.i}" type="button">${SV.check}已到達，完成</button><button class="btn ghost" data-act="totrip" type="button">看行程</button></div></div>`;
      if (ref && hav(ref, n.spot) > 8) {
        const D = hav(ref, n.spot), inT = tripIndex();
        const along = SIGHTS.filter(s => !inT.has(s.id) && s.id !== n.spot.id).map(s => [s, hav(ref, s) + hav(s, n.spot) - D])
          .filter(([s, x]) => x < Math.max(10, D * .15) && s.s >= 3).sort((a, b) => b[0].s - a[0].s || a[1] - b[1]).slice(0, 8);
        if (along.length) h += `<div class="grp"><h3>順路景點</h3><span>往 ${esc(n.spot.n)} 途中，繞路不多</span></div>
          <div class="along">${along.map(([s, x]) => `<div class="mini" data-open="${esc(s.id)}">${ph(s)}<div class="t"><b>${esc(s.n)}</b><span class="muted">多繞約 ${fmtKm(x * 1.3)}</span></div></div>`).join('')}</div>`;
      }
    } else if (t.days.some(d => d.stops.length)) {
      h += `<div class="empty" style="border-color:var(--teal)"><h3>行程全部完成！</h3><p>想再去哪裡？看看下面附近的推薦。</p></div>`;
    }
    // 附近推薦
    if (me) {
      const chips = [['all', '全部'], ...Object.entries(CATS).filter(([k]) => k !== 'custom').map(([k, c]) => [k, c.n])];
      h += `<div class="grp"><h3>附近有什麼</h3><span>依開車時間分組</span></div>
        <div class="chips" style="margin:0;padding:0 16px">${chips.map(([k, nme]) => `<button class="chip${st.nearCat === k ? ' on' : ''}" data-ncat="${k}" type="button">${nme}</button>`).join('')}</div>`;
      const cands = ALL.filter(s => !s.custom).map(s => [s, hav(me, s)]).filter(x => x[1] < 400).sort((a, b) => a[1] - b[1]).slice(0, 45).map(x => x[0]);
      const tab = tableFor(me, cands);
      const inT = tripIndex();
      const rows = cands.filter(s => st.nearCat === 'all' || s.c.includes(st.nearCat))
        .map(s => ({ s, r: (tab && tab[s.id]) || est(hav(me, s)) }));
      const G = [['30 分鐘內就到', 0, 30], ['1 小時車程', 30, 60], ['2 小時車程', 60, 120], ['值得專程前往的必去景點', 120, 300]];
      let any = false;
      G.forEach(([title, a, b], gi) => {
        const list = rows.filter(x => x.r.min >= a && x.r.min < b && (gi < 3 || x.s.s >= 5)).sort((x, y) => y.s.s - x.s.s || x.r.min - y.r.min).slice(0, gi < 3 ? 10 : 6);
        if (!list.length) return; any = true;
        h += `<div class="grp"><h3>${title}</h3><span>${list.length} 個</span></div><div class="list">${list.map(x => card(x.s, `<span class="time">· ${x.r.est ? '約 ' : ''}${fmtMin(x.r.min)}</span>`)).join('')}</div>`;
      });
      if (!any) h += `<div class="empty"><p>這附近 5 小時車程內沒有符合的景點，試試其他類別。</p></div>`;
      if (!tab && st.ui.osrm) h += `<p class="count">正在計算實際車程…（目前顯示估計值）</p>`;
    }
    v.innerHTML = h;
    lazyImgs(v);
  }

  /* ───────── 行程 ───────── */
  let sortables = [];
  function renderTrip(keepScroll) {
    const v = $('#v-trip'); const t = trip();
    const sc = v.scrollTop;
    let totKm = 0, totMin = 0, totStops = 0;
    const dayHtml = t.days.map((d, di) => {
      const { from, all } = dayPts(t, di);
      const legs = legsFor(all);
      const off = from ? 1 : 0;
      const dKm = legs.reduce((a, l) => a + l.km, 0), dMin = legs.reduce((a, l) => a + l.min, 0);
      const stay = d.stops.reduce((a, x) => a + (isCamp(BY[x.sid]) ? 0 : (BY[x.sid].t || 1)), 0);
      totKm += dKm; totMin += dMin; totStops += d.stops.filter(x => !isCamp(BY[x.sid])).length;
      const anyEst = legs.some(l => l.est);
      const stops = d.stops.map((x, i) => {
        const s = BY[x.sid]; const leg = legs[i + off - 1];
        return `<li class="stop${x.done ? ' done' : ''}" data-d="${di}" data-i="${i}">
          <span class="grip" title="拖拉排序" aria-hidden="true">⋮⋮</span><span class="num">${i + 1}</span>${ph(s)}
          <div class="si" data-open="${esc(s.id)}"><b>${esc(s.n)}</b>
            <small>${leg ? `${i === 0 && from ? '從前一晚出發 ' : ''}車程 ${leg.est ? '約' : ''}${fmtMin(leg.min)} · ${fmtKm(leg.km)} ｜ ` : ''}${isCamp(s) ? '今晚營地' : '停留 ' + fmtHr(s.t)}</small>
            ${x.note ? `<em>${esc(x.note)}</em>` : ''}</div>
          <button class="chk" data-act="done" data-d="${di}" data-i="${i}" type="button" aria-label="完成" title="標記完成">${SV.check}</button>
          <button class="ibtn" data-act="stopmenu" data-d="${di}" data-i="${i}" type="button" aria-label="更多">${SV.more}</button></li>`;
      }).join('');
      const long = dMin + stay * 60 > 11 * 60;
      return `<section class="day${di === st.activeDay ? ' active' : ''}" data-day="${di}" style="--dc:${dayCol(di)}">
        <div class="dh" data-act="selday" data-d="${di}"><span class="dn">第 ${di + 1} 天</span><span class="dd">${esc(dayDate(t, di))}</span>
          <input class="dt" data-field="t" data-d="${di}" value="${esc(d.t)}" placeholder="這天的主題…" aria-label="第 ${di + 1} 天主題">
          <button class="ibtn" data-act="daymenu" data-d="${di}" type="button" aria-label="這天的選項">${SV.more}</button></div>
        <div class="dstat">${d.stops.length ? `<span>${d.stops.filter(x => !isCamp(BY[x.sid])).length} 個景點</span>${legs.length ? `<span>開車 ${fmtMin(dMin)} · ${fmtKm(dKm)}${anyEst ? '（含估計）' : ''}</span>` : ''}<span>遊玩 ${fmtHr(stay)}</span>${long ? '<span class="warn">行程偏滿，考慮拆成兩天</span>' : ''}` : '<span>還沒有景點，從「探索」或下方推薦加入</span>'}</div>
        <ol class="stops" data-d="${di}">${stops}</ol>
        <div class="dfoot"><label class="stay">住宿<input type="text" data-field="stay" data-d="${di}" value="${esc(d.stay)}" placeholder="例如：蒂卡波湖畔民宿"></label>
          <div class="btns"><button class="btn sm" data-act="suggest" data-d="${di}" type="button">${SV.plus}加附近景點</button>${d.stops.length ? `<a class="btn sm" href="${gRoute(all)}" target="_blank" rel="noopener">${SV.nav}整天導航</a>` : ''}</div></div>
      </section>`;
    }).join('');
    const done = t.days.reduce((a, d) => a + d.stops.filter(x => x.done).length, 0);
    v.innerHTML = `<div class="thead">
        <div class="row"><select id="tripSel" aria-label="選擇行程">${st.trips.map(x => `<option value="${esc(x.id)}"${x.id === t.id ? ' selected' : ''}>${esc(x.name)}</option>`).join('')}<option value="__new">＋ 建立新行程</option></select>
          <button class="ibtn" data-act="tripmenu" type="button" aria-label="行程選項">${SV.more}</button></div>
        <div class="row small"><label class="tog">出發日 <input type="date" id="tripStart" value="${esc(t.start)}"></label>
          <button class="btn sm ghost" data-act="templates" type="button">${SV.wand}套用範本</button><button class="btn sm ghost" data-act="undo" type="button">復原</button></div>
        <div class="tsum"><span><b>${t.days.length}</b> 天</span><span><b>${totStops}</b> 個景點${done ? `（完成 ${done}）` : ''}</span><span>開車約 <b>${fmtMin(totMin)}</b></span><span><b>${fmtKm(totKm)}</b></span></div></div>
      ${totStops ? '' : `<div class="empty"><h3>開始規劃你的紐西蘭之旅</h3><p>在「探索」點景點的 ＋ 就能加入，或直接套用一個經典路線再慢慢修改。</p>
        <div class="btns"><button class="btn pri" data-act="templates" type="button">${SV.wand}套用經典路線</button><button class="btn" data-tab-go="explore" type="button">去探索景點</button></div></div>`}
      <div class="days">${dayHtml}
        <button class="btn block" data-act="addday" type="button">${SV.plus}新增一天</button>
        <div class="btns"><button class="btn sm ghost" data-act="share" type="button">分享・匯出・備份</button><button class="btn sm ghost" data-act="addplace" type="button">${SV.pin}在地圖上新增自訂地點</button></div></div>`;
    lazyImgs(v);
    if (keepScroll) v.scrollTop = sc;
    sortables.forEach(s => s.destroy()); sortables = [];
    if (window.Sortable) $$('.stops', v).forEach(ol => sortables.push(new Sortable(ol, {
      group: 'stops', handle: '.grip', animation: 160, delay: 0, fallbackTolerance: 3,
      onEnd: e => {
        const fd = +e.from.dataset.d, td = +e.to.dataset.d;
        if (fd === td && e.oldIndex === e.newIndex) return;
        mutate(t2 => { const [x] = t2.days[fd].stops.splice(e.oldIndex, 1); t2.days[td].stops.splice(e.newIndex, 0, x); }, '已調整順序');
        st.activeDay = td;
      }
    })));
  }
  function moveStop(d, i, nd, ni) {
    mutate(t => {
      const [x] = t.days[d].stops.splice(i, 1);
      if (nd >= t.days.length) t.days.push(newDay());
      t.days[nd].stops.splice(ni == null ? t.days[nd].stops.length : ni, 0, x);
    }, nd !== d ? `已移到第 ${nd + 1} 天` : '已調整順序');
  }
  function toggleDone(d, i) {
    const t = trip(); const x = t.days[d] && t.days[d].stops[i]; if (!x) return;
    mutate(t2 => { t2.days[d].stops[i].done = !t2.days[d].stops[i].done; }, x.done ? null : `完成「${BY[x.sid].n}」！`);
  }
  function stopMenu(d, i) {
    const t = trip(), x = t.days[d].stops[i], s = BY[x.sid];
    const dayOpts = t.days.map((dd, k) => k === d ? '' : `<button class="opt" data-mv="${k}" type="button"><span class="dn" style="--dc:${dayCol(k)}">第 ${k + 1} 天</span><div>${esc(dd.t || dayDate(t, k) || '')}</div></button>`).join('');
    modal(s.n, `<div class="btns"><button class="btn" data-m="up" type="button" ${i === 0 ? 'disabled' : ''}>上移</button><button class="btn" data-m="down" type="button" ${i === t.days[d].stops.length - 1 ? 'disabled' : ''}>下移</button>
        <a class="btn dark" href="${gNav(s)}" target="_blank" rel="noopener">${SV.nav}導航</a><button class="btn" data-m="open" type="button">看介紹</button></div>
      <label>備註<input type="text" id="noteIn" value="${esc(x.note)}" placeholder="例如：已訂 10:30 遊船" style="width:100%;margin-top:6px"></label>
      <button class="btn" data-m="note" type="button">儲存備註</button>
      ${dayOpts ? `<b style="font-size:14px">移到其他天</b>${dayOpts}` : ''}
      <button class="opt" data-mv="${t.days.length}" type="button"><span class="dn" style="--dc:#5d6e77">＋</span><div>移到新的一天</div></button>
      <button class="opt danger" data-m="del" type="button">${SV.trash}<div>從行程移除</div></button>`, b => {
      b.addEventListener('click', e => {
        const mv = e.target.closest('[data-mv]'); const m = e.target.closest('[data-m]');
        if (mv) { closeModal(); return moveStop(d, i, +mv.dataset.mv); }
        if (!m) return; const a = m.dataset.m;
        if (a === 'up') { closeModal(); moveStop(d, i, d, i - 1); }
        else if (a === 'down') { closeModal(); moveStop(d, i, d, i + 1); }
        else if (a === 'open') { closeModal(); openDetail(s.id); }
        else if (a === 'note') { const v = $('#noteIn', b).value.trim(); closeModal(); mutate(t2 => { t2.days[d].stops[i].note = v; }, '已儲存備註'); }
        else if (a === 'del') { closeModal(); mutate(t2 => { t2.days[d].stops.splice(i, 1); }, `已移除「${s.n}」`); }
      });
    });
  }
  function optimizeDay(di) {
    const t = trip(); const { from } = dayPts(t, di); const stops = t.days[di].stops.slice();
    const P = x => BY[x.sid];
    const tail = stops.length && isCamp(P(stops[stops.length - 1])) ? stops.pop() : null;
    if (stops.length < 3 && !(from && stops.length >= 2)) return toast('景點太少，不需要排序');
    const fixedFirst = !from;
    let order = []; let rest = stops.slice(); let cur = from;
    if (fixedFirst) { cur = P(rest[0]); order.push(rest.shift()); }
    while (rest.length) { let bi = 0, bd = 1e9; rest.forEach((x, k) => { const d = hav(cur, P(x)); if (d < bd) { bd = d; bi = k; } }); cur = P(rest[bi]); order.push(rest.splice(bi, 1)[0]); }
    const cost = arr => { let c = 0, p = from; arr.forEach(x => { if (p) c += hav(p, P(x)); p = P(x); }); if (tail && p) c += hav(p, P(tail)); return c; };
    let improved = true, guard = 0;
    while (improved && guard++ < 60) {
      improved = false;
      for (let a = fixedFirst ? 1 : 0; a < order.length - 1; a++) for (let b = a + 1; b < order.length; b++) {
        const n = order.slice(0, a).concat(order.slice(a, b + 1).reverse(), order.slice(b + 1));
        if (cost(n) < cost(order) - 0.05) { order = n; improved = true; }
      }
    }
    const before = cost(stops), after = cost(order);
    if (after >= before - 0.5) return toast('目前順序已經很順路了');
    mutate(t2 => { t2.days[di].stops = tail ? order.concat(tail) : order; }, `已重新排序，少開約 ${fmtKm((before - after) * 1.3)}`);
  }
  function dayMenu(di) {
    const t = trip();
    modal(`第 ${di + 1} 天`, `
      <button class="opt" data-m="opt" type="button">${SV.wand}<div><b>自動排出最順路的順序</b><small>依距離重新排列這天的景點</small></div></button>
      <button class="opt" data-m="fit" type="button">${SV.pin}<div><b>在地圖上看這天</b></div></button>
      <button class="opt" data-m="insert" type="button">${SV.plus}<div><b>在這天後面插入一天</b></div></button>
      <button class="opt" data-m="up" type="button" ${di === 0 ? 'disabled' : ''}><div><b>和前一天對調</b></div></button>
      <button class="opt" data-m="down" type="button" ${di === t.days.length - 1 ? 'disabled' : ''}><div><b>和後一天對調</b></div></button>
      <button class="opt" data-m="reset" type="button"><div><b>取消這天的完成標記</b></div></button>
      <button class="opt danger" data-m="del" type="button">${SV.trash}<div><b>刪除這一天</b><small>這天的景點會一起移除</small></div></button>`, b => {
      b.addEventListener('click', e => {
        const m = e.target.closest('[data-m]'); if (!m || m.disabled) return; closeModal();
        const a = m.dataset.m;
        if (a === 'opt') optimizeDay(di);
        else if (a === 'fit') { st.activeDay = di; drawTrip(); renderTrip(true); fitPts(dayPts(t, di).all); if (isMobile()) setSheet('peek'); }
        else if (a === 'insert') mutate(t2 => { t2.days.splice(di + 1, 0, newDay()); }, `已插入第 ${di + 2} 天`);
        else if (a === 'up' || a === 'down') { const j = a === 'up' ? di - 1 : di + 1; mutate(t2 => { [t2.days[di], t2.days[j]] = [t2.days[j], t2.days[di]]; }, '已對調'); st.activeDay = j; }
        else if (a === 'reset') mutate(t2 => { t2.days[di].stops.forEach(x => { x.done = false; }); });
        else if (a === 'del') {
          if (t.days.length === 1) return mutate(t2 => { t2.days[0] = newDay(); }, '已清空');
          mutate(t2 => { t2.days.splice(di, 1); }, `已刪除第 ${di + 1} 天`);
        }
      });
    });
  }
  function suggestFor(di) {
    const t = trip(); const { all } = dayPts(t, di);
    const next = t.days[di + 1] && t.days[di + 1].stops[0] ? BY[t.days[di + 1].stops[0].sid] : null;
    const anchor = all.length ? all[all.length - 1] : st.me;
    if (!anchor) return toast('這天還沒有景點，先從「探索」加入第一個景點吧');
    const inT = tripIndex();
    const cands = SIGHTS.filter(s => !inT.has(s.id)).map(s => [s, hav(anchor, s)]).filter(x => x[1] < 220).sort((a, b) => a[1] - b[1]).slice(0, 40).map(x => x[0]);
    const build = tab => cands.map(s => {
      const r = (tab && tab[s.id]) || est(hav(anchor, s));
      return { s, r, score: s.s * 2 - r.min / 30 - (next ? Math.max(0, hav(s, next) - hav(anchor, next)) / 40 : 0) };
    }).sort((a, b) => b.score - a.score);
    const pick = arr => { const near = arr.filter(x => x.r.min < 150); return (near.length >= 6 ? near : arr.filter(x => x.r.min < 270)).slice(0, 14); };
    const html = (list, tab) => list.length ? `<p class="muted" style="margin:0;font-size:13px">從「${esc(anchor.n || '目前位置')}」出發，依推薦度與開車時間排序${next ? '，也會考慮往隔天的方向' : ''}。${tab ? '' : '<br>正在計算實際車程…'}</p>
      <div class="list" style="padding:0">${list.map(x => card(x.s, `<span class="time">· 開車${x.r.est ? '約' : ''} ${fmtMin(x.r.min)}</span>`)).join('')}</div>` : '<p>4.5 小時車程內沒有其他未安排的景點了。</p>';
    const tab0 = tableFor(anchor, cands, data => { const box = $('#sugbox'); if (box) { box.innerHTML = html(pick(build(data)), data); lazyImgs(box); } });
    modal(`第 ${di + 1} 天附近推薦`, `<div id="sugbox" style="display:grid;gap:10px">${html(pick(build(tab0)), tab0)}</div>`, b => {
      lazyImgs(b);
      b.addEventListener('click', e => {
        const a = e.target.closest('[data-add]'); if (a) { e.stopPropagation(); addTo(di, a.dataset.add); a.textContent = '✓'; a.classList.add('in'); return; }
        const o = e.target.closest('[data-open]'); if (o) { closeModal(); openDetail(o.dataset.open); }
      }, true);
    });
  }
  function tripMenu() {
    const t = trip();
    modal('行程選項', `
      <button class="opt" data-m="rename" type="button"><div><b>重新命名</b><small>${esc(t.name)}</small></div></button>
      <button class="opt" data-m="dup" type="button"><div><b>複製一份行程</b><small>想比較兩種路線時很好用</small></div></button>
      <button class="opt" data-m="fit" type="button">${SV.pin}<div><b>在地圖上看整趟行程</b></div></button>
      <button class="opt" data-m="share" type="button"><div><b>分享・匯出・備份</b></div></button>
      <button class="opt" data-m="reset" type="button"><div><b>清除所有完成標記</b></div></button>
      <button class="opt danger" data-m="del" type="button">${SV.trash}<div><b>刪除這個行程</b></div></button>`, b => {
      b.addEventListener('click', e => {
        const m = e.target.closest('[data-m]'); if (!m) return; closeModal();
        const a = m.dataset.m;
        if (a === 'rename') ask('重新命名行程', '行程名稱', t.name, v => mutate(t2 => { t2.name = v; }));
        else if (a === 'dup') { snap(); const c = JSON.parse(JSON.stringify(t)); c.id = 't' + uid(); c.name = t.name + '（副本）'; st.trips.push(c); st.cur = c.id; saveTrips(); refreshAll(); toast('已複製行程', '復原', undo); }
        else if (a === 'fit') { fitPts(t.days.flatMap(d => d.stops.map(x => BY[x.sid])), 9); if (isMobile()) setSheet('peek'); }
        else if (a === 'share') shareMenu();
        else if (a === 'reset') mutate(t2 => t2.days.forEach(d => d.stops.forEach(x => { x.done = false; })), '已清除完成標記');
        else if (a === 'del') confirmBox('刪除行程', `確定要刪除「${t.name}」嗎？`, '刪除', () => {
          snap(); st.trips = st.trips.filter(x => x.id !== t.id); st.cur = st.trips[0] ? st.trips[0].id : null; saveTrips(); refreshAll(); toast('已刪除行程', '復原', undo);
        }, true);
      });
    });
  }
  function templatesMenu() {
    modal('經典路線範本', TEMPLATES.map(tp => {
      const ids = tp.days.flatMap(d => d.s);
      const must = [...new Set(ids)].map(i => BY[i]).filter(s => s && s.s >= 5).slice(0, 5).map(s => s.n).join('、');
      return `<button class="opt" data-tp="${tp.id}" type="button"><div><b>${esc(tp.n)}${tp.camper ? ' <span class="badge" style="background:#5f7a1f;color:#fff">露營車</span>' : ''}</b><small>${esc(tp.d)}</small><small>必去：${esc(must)}</small></div></button>`;
    }).join('') + '<p class="muted" style="margin:0;font-size:12.5px">會建立成一個新的行程，不會覆蓋你現有的行程。套用後可以自由增刪、拖拉調整。</p>', b => {
      b.addEventListener('click', e => {
        const o = e.target.closest('[data-tp]'); if (!o) return; closeModal();
        const tp = TEMPLATES.find(x => x.id === o.dataset.tp);
        snap();
        const t = newTrip(tp.n);
        t.days = tp.days.map(d => ({ id: uid(), t: d.t, stay: d.stay, stops: d.s.filter(i => BY[i]).map(sid => ({ sid, done: false, note: '' })) }));
        st.trips.push(t); st.cur = t.id; st.activeDay = 0; saveTrips();
        if (st.tab !== 'trip') switchTab('trip'); else refreshAll();
        fitPts(t.days.flatMap(d => d.stops.map(x => BY[x.sid])), 9);
        toast(`已建立「${tp.n}」`, '復原', undo);
      });
    });
  }
  function tripText(t) {
    const lines = [`【${t.name}】${t.start ? ' 出發日 ' + t.start : ''}`];
    t.days.forEach((d, i) => {
      lines.push('', `第 ${i + 1} 天 ${dayDate(t, i)}${d.t ? '｜' + d.t : ''}`);
      d.stops.forEach((x, k) => { const s = BY[x.sid]; lines.push(`  ${k + 1}. ${s.n}（${s.en || '自訂'}）${isCamp(s) ? '過夜營地' : '停留 ' + fmtHr(s.t)}${x.note ? ' — ' + x.note : ''}`); });
      if (d.stay) lines.push(`  住宿：${d.stay}`);
    });
    return lines.join('\n');
  }
  function backupData() { return { app: 'nz-trip-planner', v: 1, exported: new Date().toISOString(), trips: st.trips, custom: st.custom }; }
  function importData(obj) {
    if (!obj || !Array.isArray(obj.trips)) throw new Error('格式不正確');
    snap();
    (obj.custom || []).forEach(c => {
      if (!c || typeof c.id !== 'string' || !/^c-[\w-]+$/.test(c.id) || BY[c.id] || !isFinite(c.lat) || !isFinite(c.lng)) return;
      st.custom.push({ id: c.id, n: String(c.n || '自訂地點').slice(0, 60), en: '', w: '', lat: +c.lat, lng: +c.lng, r: REGIONS[c.r] ? c.r : 'auckland', c: ['custom'], s: 3, t: 1,
        d: String(c.d || '自訂地點').slice(0, 300), h: [], tip: '', best: '', fee: '', book: false, custom: true });
    });
    store.set(K.custom, st.custom); reindex();
    let n = 0;
    obj.trips.forEach(t => {
      if (!t || !Array.isArray(t.days)) return;
      const c = { id: 't' + uid(), name: String(t.name || '匯入的行程').slice(0, 60), start: /^\d{4}-\d{2}-\d{2}$/.test(t.start || '') ? t.start : '',
        days: t.days.map(d => ({ id: uid(), t: String(d.t || '').slice(0, 60), stay: String(d.stay || '').slice(0, 60), stops: (d.stops || []).filter(x => x && BY[x.sid]).map(x => ({ sid: x.sid, done: !!x.done, note: String(x.note || '').slice(0, 120) })) })) };
      if (!c.days.length) c.days.push(newDay());
      st.trips.push(c); st.cur = c.id; n++;
    });
    saveTrips(); refreshAll(); toast(`已匯入 ${n} 個行程`, '復原', undo);
  }
  function shareMenu() {
    const t = trip();
    modal('分享・匯出・備份', `
      <button class="opt" data-m="text" type="button"><div><b>複製文字版行程</b><small>貼到 LINE、記事本或傳給旅伴</small></div></button>
      <button class="opt" data-m="code" type="button"><div><b>複製行程分享碼</b><small>旅伴貼到他的「匯入」就能得到同一份行程</small></div></button>
      <button class="opt" data-m="file" type="button"><div><b>下載完整備份檔（.json）</b><small>包含所有行程與自訂地點</small></div></button>
      <label class="opt" style="cursor:pointer"><div><b>匯入備份檔</b><small>選擇之前下載的 .json 檔</small></div><input type="file" id="impFile" accept=".json,application/json" hidden></label>
      <div><b style="font-size:14px">貼上分享碼匯入</b><textarea id="impText" rows="3" placeholder="把旅伴給你的分享碼貼在這裡" style="margin-top:6px"></textarea><button class="btn sm" data-m="paste" type="button" style="margin-top:6px">匯入</button></div>`, b => {
      b.addEventListener('click', e => {
        const m = e.target.closest('[data-m]'); if (!m) return; const a = m.dataset.m;
        if (a === 'text') copy(tripText(t), '已複製文字版行程');
        else if (a === 'code') copy(JSON.stringify({ app: 'nz-trip-planner', v: 1, trips: [t], custom: st.custom.filter(c => t.days.some(d => d.stops.some(x => x.sid === c.id))) }), '已複製分享碼');
        else if (a === 'file') {
          const blob = new Blob([JSON.stringify(backupData(), null, 1)], { type: 'application/json' });
          const u = URL.createObjectURL(blob); const link = document.createElement('a');
          link.href = u; link.download = `紐西蘭行程備份-${new Date().toLocaleDateString('sv')}.json`; document.body.appendChild(link); link.click(); link.remove();
          setTimeout(() => URL.revokeObjectURL(u), 2000);
        } else if (a === 'paste') {
          try { importData(JSON.parse($('#impText', b).value.trim())); closeModal(); } catch { toast('分享碼格式不正確'); }
        }
      });
      $('#impFile', b).addEventListener('change', async e => {
        const f = e.target.files[0]; if (!f) return;
        try { importData(JSON.parse(await f.text())); closeModal(); } catch { toast('檔案格式不正確'); }
      });
    });
  }

  /* ───────── 自訂地點 ───────── */
  function addCustomAt(ll) {
    ask('新增自訂地點', '地點名稱（例如：住宿、餐廳、朋友家）', '', name => {
      const near = nearestSpot(ll, 9999);
      const s = { id: 'c-' + uid(), n: name, en: '', w: '', lat: +ll.lat.toFixed(5), lng: +ll.lng.toFixed(5), r: near ? near.s.r : 'auckland', c: ['custom'], s: 3, t: 1,
        d: `我自己新增的地點${near ? `，靠近${near.s.n}（約 ${fmtKm(near.d)}）` : ''}。`, h: [], tip: '', best: '', fee: '', book: false, custom: true };
      st.custom.push(s); store.set(K.custom, st.custom); reindex(); refreshMarkers();
      openDetail(s.id, { fly: false }); toast('已新增，可以加入行程了');
    });
  }
  function deleteCustom(id) {
    const s = BY[id];
    confirmBox('刪除自訂地點', `確定刪除「${s.n}」？行程中的這個地點也會一併移除。`, '刪除', () => {
      snap(); st.custom = st.custom.filter(c => c.id !== id); store.set(K.custom, st.custom);
      st.trips.forEach(t => t.days.forEach(d => { d.stops = d.stops.filter(x => x.sid !== id); }));
      reindex(); saveTrips(); closeDetail(); refreshAll(); toast('已刪除');
    }, true);
  }

  /* ───────── 資訊 ───────── */
  function renderInfo() {
    const v = $('#v-info');
    const cnt = r => SIGHTS.filter(s => s.r === r).length;
    const must = r => SPOTS.filter(s => s.r === r && s.s >= 5).slice(0, 3).map(s => s.n).join('、');
    v.innerHTML = `<div class="info">
      <div class="hero"><h2>Kia ora！歡迎來到紐西蘭</h2>
        <ol><li><b>探索</b>：瀏覽 ${SIGHTS.length} 個精選景點與 ${SPOTS.length - SIGHTS.length} 個露營車營地，紅框金邊的是必去景點。</li><li>按景點的 <b>＋</b> 加入行程，會自動排在最順路的位置。</li>
        <li><b>我的行程</b>：拖拉 ⋮⋮ 調整順序或移到別天，看每天的車程。</li><li>出發後打開 <b>附近・下一站</b>：知道下一站、順路景點與附近好去處。</li></ol></div>
      <div><h3 style="margin-bottom:10px">地區導覽</h3><div class="regions">${Object.entries(REGIONS).map(([k, r]) => `<button class="reg" data-region="${k}" type="button"><span>${r.i === 'N' ? '北島' : '南島'} · ${cnt(k)} 個景點</span><b>${esc(r.n)}</b><small>${esc(r.d)}</small>${must(k) ? `<small>必去：${esc(must(k))}</small>` : ''}</button>`).join('')}</div></div>
      <div><h3 style="margin-bottom:10px">自駕與旅遊須知</h3><div class="tips">${TIPS.map(([a, b], i) => `<details class="tipx"${i < 3 ? ' open' : ''}><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('')}</div></div>
      ${CAMPER_TIPS.length ? `<div><h3 style="margin-bottom:10px">露營車自駕須知</h3><div class="tips">${CAMPER_TIPS.map(([a, b], i) => `<details class="tipx"${i < 2 ? ' open' : ''}><summary>${esc(a)}</summary><p>${esc(b)}</p></details>`).join('')}</div></div>` : ''}
      <div><h3 style="margin-bottom:10px">設定與資料</h3><div class="tips">
        <label class="tog"><input type="checkbox" id="osrmTog" ${st.ui.osrm ? 'checked' : ''}><span>使用線上路線服務計算實際車程（關閉則用直線距離估算）</span></label>
        <div class="btns"><button class="btn sm" data-act="addplace" type="button">${SV.pin}新增自訂地點</button><button class="btn sm" data-act="share" type="button">備份・匯入</button><button class="btn sm" data-act="clearcache" type="button">清除照片與路線快取</button><button class="btn sm" data-act="resetall" type="button" style="color:var(--red)">清除所有資料</button></div>
        ${st.custom.length ? `<p style="margin:0">我的自訂地點：${st.custom.map(c => `<a href="#" data-open="${esc(c.id)}">${esc(c.n)}</a>`).join('、')}</p>` : ''}
        <p class="muted" style="margin:0;font-size:13px">你的行程只存在這台裝置的瀏覽器中。換手機或清除瀏覽資料前，請先「下載備份檔」。</p></div></div>
      <div><h3 style="margin-bottom:10px">安裝到手機主畫面</h3><p class="muted" style="margin:0;font-size:14px">iPhone：用 Safari 開啟 → 分享 → 加入主畫面。Android：Chrome 選單 → 安裝應用程式。安裝後看過的地圖與照片會快取，訊號不好時仍可查看行程。</p></div>
      <p class="src">地圖：© <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener">OpenStreetMap</a> 貢獻者、CARTO、OpenTopoMap、Esri。照片：Wikipedia / Wikimedia Commons（各作者授權）。路線：OSRM。天氣：Open-Meteo。景點介紹與建議時間為一般參考，出發前請以 DOC 與官方網站最新公告為準。</p>
    </div>`;
    $('#osrmTog').onchange = e => { st.ui.osrm = e.target.checked; store.set(K.ui, st.ui); toast(st.ui.osrm ? '已開啟線上車程計算' : '改用估算車程'); };
  }

  /* ───────── 全域點擊事件 ───────── */
  document.addEventListener('click', e => {
    const add = e.target.closest('[data-add]');
    if (add && !add.closest('#modal')) { e.stopPropagation(); return addFlow(add.dataset.add); }
    const g = e.target.closest('[data-g]'); if (g) return gallery(+g.dataset.g);
    const tg = e.target.closest('[data-tab-go]'); if (tg) return switchTab(tg.dataset.tabGo);
    const rg = e.target.closest('[data-region]');
    if (rg) { clearFilters(); st.f.region = rg.dataset.region; fillRegions(); switchTab('explore'); renderExploreList(); fitPts(filtered(false), 10); return; }
    const nc = e.target.closest('[data-ncat]'); if (nc) { st.nearCat = nc.dataset.ncat; return renderNear(); }
    const a = e.target.closest('[data-act]');
    if (a) {
      const act = a.dataset.act, d = +a.dataset.d, i = +a.dataset.i;
      if (a.tagName === 'A') e.preventDefault();
      switch (act) {
        case 'back': return closeDetail();
        case 'locate': return locate(true);
        case 'watch': return toggleWatch();
        case 'pickme': return setMapMode('pickMe', '點一下地圖，設定你目前的位置');
        case 'addplace': closeModal(); return setMapMode('addPlace', '點一下地圖，新增自訂地點');
        case 'hereis': { const s = BY[st.detail]; setMe({ lat: s.lat, lng: s.lng, src: 'manual' }, false); toast(`已將位置設在「${s.n}」`, '看附近', () => switchTab('near')); return; }
        case 'delcustom': return deleteCustom(st.detail);
        case 'done': return toggleDone(d, i);
        case 'stopmenu': return stopMenu(d, i);
        case 'daymenu': e.stopPropagation(); return dayMenu(d);
        case 'selday':
          if (e.target.closest('input,button')) return;
          st.activeDay = d; drawTrip(); $$('.day').forEach(x => x.classList.toggle('active', +x.dataset.day === d));
          return fitPts(dayPts(trip(), d).all);
        case 'suggest': return suggestFor(d);
        case 'addday': return mutate(t => { t.days.push(newDay()); st.activeDay = t.days.length - 1; }, `已新增第 ${trip().days.length + 1} 天`);
        case 'tripmenu': return tripMenu();
        case 'templates': return templatesMenu();
        case 'share': closeModal(); return shareMenu();
        case 'undo': return undo();
        case 'totrip': return switchTab('trip');
        case 'clearf': return clearFilters();
        case 'clearcache':
          Object.keys(imgCache).forEach(k => delete imgCache[k]); Object.keys(routeCache).forEach(k => delete routeCache[k]);
          store.set(K.img, {}); store.set(K.route, {}); return toast('已清除快取');
        case 'resetall':
          return confirmBox('清除所有資料', '會刪除所有行程、自訂地點與設定，且無法復原。建議先下載備份。', '全部清除', () => {
            Object.values(K).forEach(k => { try { localStorage.removeItem(k); } catch { /* */ } });
            location.reload();
          }, true);
      }
      return;
    }
    const o = e.target.closest('[data-open]');
    if (o && !o.closest('#modal')) { if (o.tagName === 'A') e.preventDefault(); openDetail(o.dataset.open); }
  });
  document.addEventListener('change', e => {
    const el = e.target;
    if (el.id === 'tripSel') {
      if (el.value === '__new') { ask('建立新行程', '行程名稱', '我的紐西蘭之旅', v => { snap(); const t = newTrip(v); st.trips.push(t); st.cur = t.id; st.activeDay = 0; saveTrips(); refreshAll(); }); el.value = st.cur; }
      else { st.cur = el.value; st.activeDay = 0; saveTrips(); refreshAll(); const t = trip(); fitPts(t.days.flatMap(d => d.stops.map(x => BY[x.sid])), 9); }
    } else if (el.id === 'tripStart') mutate(t => { t.start = el.value; });
    else if (el.dataset.field) { const d = +el.dataset.d, f = el.dataset.field, v = el.value.trim().slice(0, 60); mutate(t => { if (t.days[d]) t.days[d][f] = v; }); }
  });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { if (!$('#modal').hidden) closeModal(); else if (st.mapMode) setMapMode(null); else if (!$('#detail').hidden) closeDetail(); }
    if (!$('#detail').hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight') && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName)) gallery(e.key === 'ArrowLeft' ? -1 : 1);
    if (e.key === 'Enter' && e.target.dataset && e.target.dataset.field) e.target.blur();
  });
  window.addEventListener('online', () => toast('已恢復網路連線'));
  window.addEventListener('offline', () => toast('目前離線：已存的行程與看過的地圖仍可使用'));

  /* ───────── 啟動 ───────── */
  if (isMobile()) map.fitBounds([[-47.2, 166.5], [-34.4, 178.5]], { paddingTopLeft: [10, 10], paddingBottomRight: [10, sheetVis() + 10] });
  initExplore();
  trip(); saveTrips();
  renderExploreList(); drawTrip(); drawMe(); updateBadge();
  const t0 = trip();
  if (t0.days.some(d => d.stops.length)) {
    const ti = todayIdx(t0);
    if (ti >= 0) { st.activeDay = ti; switchTab('near'); }
  }
  const h0 = location.hash.match(/^#s-(.+)$/);
  if (h0 && BY[decodeURIComponent(h0[1])]) openDetail(decodeURIComponent(h0[1]), { push: false });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    navigator.serviceWorker.register('sw.js').catch(() => { /* 不支援時略過 */ });
    // 有新版本接手時自動重新整理一次（第一次安裝時不重整）
    if (navigator.serviceWorker.controller) { let reloaded = false; navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } }); }
  }
})();
