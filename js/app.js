import { SYMBOLS, CATEGORIES, isJurteType, jurteCorners } from './symbols.js';
import * as M from './model.js';
import * as R from './render.js';
import * as MAP from './map.js';

const $ = (s) => document.querySelector(s);
const svg = $('#canvas');

const AUTOSAVE_KEY = 'dodekagon:autosave';
const PLANS_KEY = 'dodekagon:plans';

let plan = M.createPlan();
let view = { scale: 14, zoom: 1, tx: 60, ty: 60, textPx: 14 };
let selectionId = null;
let placeType = null;
const history = new M.History();
let drag = null;
let dragSnapshot = null;

let mapMode = false;
const mapState = { lat: 47.55, lon: 10.0, z: 13 };
let mapSel = null;
let selectArmed = false;
let selDrag = null;
let mapDrag = null;

const TILESERVER_KEY = 'dodekagon:tileserver';
let tileServer = MAP.DEFAULT_TILE_SERVER;
let tileProbeFailed = false;
let tileStats = { ok: 0, err: 0, total: 0 };

function paintTileStats() {
  const n = svg.querySelector('#tile-stats');
  if (n) n.textContent = `Kacheln: ${tileStats.ok}/${tileStats.total} geladen${tileStats.err ? ` · ${tileStats.err} fehlgeschlagen` : ''}`;
}

function probeTiles() {
  tileProbeFailed = false;
  const z = mapState.z;
  const gx = Math.floor(MAP.lonToX(mapState.lon, z) / MAP.TILE_SIZE);
  const gy = Math.floor(MAP.latToY(mapState.lat, z) / MAP.TILE_SIZE);
  const img = new Image();
  img.onerror = () => {
    tileProbeFailed = true;
    if (mapMode) renderMapMode(); else renderAll();
  };
  img.src = MAP.tileUrl(tileServer, z, gx, gy);
}

function toast(msg) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => t.classList.remove('show'), 3200);
}

let autosaveTimer = null;
function autosave() {
  clearTimeout(autosaveTimer);
  autosaveTimer = setTimeout(() => {
    try { localStorage.setItem(AUTOSAVE_KEY, M.serializePlan(plan)); } catch { /* Speicher voll/gesperrt */ }
  }, 400);
}

function mutate(fn) {
  const before = M.serializePlan(plan);
  fn();
  history.push(before);
  autosave();
  renderAll();
}

function loadPlan(p) {
  plan = p;
  selectionId = null;
  placeType = null;
  history.clear();
  history.push(M.serializePlan(plan));
  if (mapMode) renderMapMode(); else renderAll();
  syncToolbar();
  autosave();
}

function undo() {
  const prev = history.undo(M.serializePlan(plan));
  if (!prev) return;
  plan = M.deserializePlan(prev);
  selectionId = null;
  renderAll();
  autosave();
}

function redo() {
  const next = history.redo(M.serializePlan(plan));
  if (!next) return;
  plan = M.deserializePlan(next);
  selectionId = null;
  renderAll();
  autosave();
}

function toWorld(e) {
  const r = svg.getBoundingClientRect();
  const k = view.scale * view.zoom;
  return { x: (e.clientX - r.left - view.tx) / k, y: (e.clientY - r.top - view.ty) / k };
}

function placeElementAt(type, wpt) {
  const el = M.addElement(plan, type, wpt);
  if (isJurteType(el.type)) {
    const js = M.jurteSnap(plan, el, el.x, el.y);
    if (js) M.updateElement(plan, el.id, { x: js.x, y: js.y, rotation: js.rotation });
  }
  selectionId = el.id;
}

function renderAll() {
  R.renderApp(svg, plan, view);
  drawHandles();
  updateProps();
  renderOverview();
  renderList();
  updateStatus();
  $('#zoom-label').textContent = `${Math.round(view.zoom * 100)} %`;
}

function renderOverview() {
  const div = $('#overview');
  div.innerHTML = '';
  const total = document.createElement('div');
  total.className = 'overview-total';
  total.textContent = `${plan.elements.length} Element(e) · Fläche ${plan.width} × ${plan.height} m`;
  div.appendChild(total);
  const counts = {};
  for (const el of plan.elements) {
    const cat = (SYMBOLS[el.type] && SYMBOLS[el.type].category) || 'sonstiges';
    counts[cat] = (counts[cat] || 0) + 1;
  }
  for (const c of CATEGORIES) {
    if (!counts[c.id]) continue;
    const row = document.createElement('div');
    row.className = 'overview-row';
    row.textContent = `${counts[c.id]}× ${c.label}`;
    div.appendChild(row);
  }
  const jurtas = plan.elements.filter((e) => isJurteType(e.type));
  if (jurtas.length) {
    const sub = document.createElement('div');
    sub.className = 'overview-sub';
    sub.textContent = 'Jurten / Belegung:';
    div.appendChild(sub);
    for (const j of jurtas) {
      const row = document.createElement('div');
      row.className = 'overview-row jurte';
      row.textContent = `${SYMBOLS[j.type].label} – ${jurteCorners(j.type)} Stangen${j.label && j.label !== SYMBOLS[j.type].label ? ` – ${j.label}` : ''}`;
      div.appendChild(row);
    }
  }
}

function drawHandles() {
  const old = svg.querySelector('#handles');
  if (old) old.remove();
  const el = selectionId ? M.getElement(plan, selectionId) : null;
  if (!el || mapMode) return;
  const k = view.scale * view.zoom;
  const rad = ((el.rotation || 0) * Math.PI) / 180;
  const cos = Math.cos(rad);
  const sin = Math.sin(rad);
  const toScreen = (lx, ly) => ({
    x: view.tx + el.x * k + (lx * cos - ly * sin) * k,
    y: view.ty + el.y * k + (lx * sin + ly * cos) * k,
  });
  const corners = [
    toScreen(-el.w / 2, -el.h / 2),
    toScreen(el.w / 2, -el.h / 2),
    toScreen(el.w / 2, el.h / 2),
    toScreen(-el.w / 2, el.h / 2),
  ];
  const g = R.hSvg(R.h('g', { id: 'handles' }));
  g.appendChild(R.hSvg(R.h('polygon', { class: 'selection-outline', points: corners.map((c) => `${c.x},${c.y}`).join(' ') })));
  const se = toScreen(el.w / 2, el.h / 2);
  const top = toScreen(0, -el.h / 2);
  const rot = toScreen(0, -el.h / 2 - 26 / k);
  g.appendChild(R.hSvg(R.h('line', { x1: top.x, y1: top.y, x2: rot.x, y2: rot.y, stroke: '#2563eb', 'stroke-width': 1.5, 'pointer-events': 'none' })));
  g.appendChild(R.hSvg(R.h('circle', { class: 'handle', 'data-handle': 'rotate', cx: rot.x, cy: rot.y, r: 6 })));
  g.appendChild(R.hSvg(R.h('circle', { class: 'handle', 'data-handle': 'resize', cx: se.x, cy: se.y, r: 6 })));
  svg.appendChild(g);
}

function symbolIcon(type, w, hgt) {
  const sym = SYMBOLS[type];
  if (!sym) return document.createElement('span');
  const dw = sym.defaultSize.w;
  const dh = sym.defaultSize.h;
  const s = document.createElementNS(R.SVGNS, 'svg');
  s.setAttribute('viewBox', `${-dw / 2 - 1.5} ${-dh / 2 - 1.5} ${dw + 3} ${dh + 3}`);
  s.setAttribute('width', w);
  s.setAttribute('height', hgt);
  let nodes = sym.draw(R.h, { w: dw, h: dh, color: sym.color, label: '' });
  if (!nodes.length) {
    nodes = [R.h('text', { x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': 4, 'font-family': 'sans-serif', fill: sym.color }, ['Aa'])];
  }
  const g = document.createElementNS(R.SVGNS, 'g');
  for (const n of nodes) g.appendChild(R.hSvg(n));
  s.appendChild(g);
  return s;
}

function buildPalette() {
  const pal = $('#palette');
  pal.innerHTML = '';
  for (const cat of CATEGORIES) {
    const div = document.createElement('div');
    div.className = 'cat';
    const lbl = document.createElement('div');
    lbl.className = 'cat-label';
    lbl.textContent = cat.label;
    div.appendChild(lbl);
    const grid = document.createElement('div');
    grid.className = 'sym-grid';
    for (const [type, sym] of Object.entries(SYMBOLS)) {
      if (sym.category !== cat.id) continue;
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'sym' + (placeType === type ? ' active' : '');
      b.title = sym.jurteCorners ? `${sym.label} – ${sym.jurteCorners} Eckstangen, rastet an anderen Jurten an Seiten-/Eckstangen ein (Jurtenburg)` : sym.label;
      b.draggable = true;
      b.appendChild(symbolIcon(type, 40, 30));
      const span = document.createElement('span');
      span.textContent = sym.label;
      b.appendChild(span);
      b.addEventListener('click', () => {
        placeType = placeType === type ? null : type;
        syncPlaceCursor();
        toast(placeType ? `Platzieren: ${sym.label} – Klick auf die Fläche, Esc beendet` : 'Platziermodus beendet');
      });
      b.addEventListener('dragstart', (e) => {
        placeType = type;
        e.dataTransfer.setData('text/plain', type);
        e.dataTransfer.effectAllowed = 'copy';
        syncPlaceCursor();
      });
      grid.appendChild(b);
    }
    div.appendChild(grid);
    pal.appendChild(div);
  }
}

function syncPlaceCursor() {
  svg.classList.toggle('placing', !!placeType && !mapMode);
  for (const b of document.querySelectorAll('.sym')) b.classList.remove('active');
  if (placeType) {
    const idx = Object.keys(SYMBOLS).indexOf(placeType);
    const btns = document.querySelectorAll('.sym');
    if (btns[idx]) btns[idx].classList.add('active');
  }
}

function setIfNotActive(sel, v) {
  const el = $(sel);
  if (document.activeElement !== el) el.value = v;
}

function updateProps() {
  const el = selectionId ? M.getElement(plan, selectionId) : null;
  $('#props-empty').hidden = !!el;
  $('#props-body').hidden = !el;
  if (!el) return;
  setIfNotActive('#prop-label', el.label || '');
  setIfNotActive('#prop-color', el.color);
  setIfNotActive('#prop-w', el.w);
  setIfNotActive('#prop-h', el.h);
  setIfNotActive('#prop-rot', el.rotation || 0);
  const isJ = isJurteType(el.type);
  $('#prop-jurte-row').hidden = !isJ;
  if (isJ) $('#prop-jurte').textContent = `${jurteCorners(el.type)} Eckstangen · Ø ${Math.min(el.w, el.h)} m`;
}

function renderList() {
  const ul = $('#element-list');
  ul.innerHTML = '';
  for (let i = plan.elements.length - 1; i >= 0; i--) {
    const el = plan.elements[i];
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'list-row' + (el.id === selectionId ? ' active' : '');
    b.appendChild(symbolIcon(el.type, 26, 20));
    const span = document.createElement('span');
    span.textContent = el.label || SYMBOLS[el.type]?.label || el.type;
    b.appendChild(span);
    b.addEventListener('click', () => {
      selectionId = el.id;
      renderAll();
    });
    li.appendChild(b);
    ul.appendChild(li);
  }
}

function updateStatus(pos) {
  const posEl = $('#status-pos');
  const selEl = $('#status-sel');
  if (mapMode) {
    posEl.textContent = pos ? `Lat ${pos.lat.toFixed(5)} · Lon ${pos.lon.toFixed(5)} · Zoom ${mapState.z}` : '';
  } else if (pos) {
    posEl.textContent = `x ${pos.x.toFixed(1)} m · y ${pos.y.toFixed(1)} m`;
  } else {
    posEl.textContent = '';
  }
  const el = selectionId ? M.getElement(plan, selectionId) : null;
  selEl.textContent = el ? `${SYMBOLS[el.type]?.label || el.type}${el.label ? ` – ${el.label}` : ''} (${el.w} × ${el.h} m)` : `${plan.elements.length} Elemente`;
}

function syncToolbar() {
  setIfNotActive('#meta-title', plan.meta.title || '');
  setIfNotActive('#meta-event', plan.meta.event || '');
  setIfNotActive('#meta-date', plan.meta.date || '');
  setIfNotActive('#meta-author', plan.meta.author || '');
  setIfNotActive('#plan-name', plan.name || '');
  setIfNotActive('#grid-size', plan.gridSize);
  setIfNotActive('#plan-w', plan.width);
  setIfNotActive('#plan-h', plan.height);
  $('#chk-grid').checked = plan.showGrid !== false;
  $('#chk-legend').checked = plan.overlays.legend !== false;
  $('#chk-compass').checked = plan.overlays.compass !== false;
  $('#chk-scalebar').checked = plan.overlays.scaleBar !== false;
  $('#chk-title').checked = plan.overlays.title !== false;
  $('#btn-clear-map').hidden = !plan.map;
  document.title = `${plan.name} – Dodekagon`;
}

function fitView() {
  const W = svg.clientWidth || 900;
  const H = svg.clientHeight || 600;
  const m = 40;
  const z = Math.min((W - 2 * m) / (plan.width * view.scale), (H - 2 * m) / (plan.height * view.scale));
  view.zoom = M.clamp(z, 0.05, 8);
  view.tx = (W - plan.width * view.scale * view.zoom) / 2;
  view.ty = (H - plan.height * view.scale * view.zoom) / 2;
  renderAll();
}

function zoomAt(cx, cy, factor) {
  const z1 = M.clamp(view.zoom * factor, 0.15, 6);
  const k0 = view.scale * view.zoom;
  const k1 = view.scale * z1;
  view.tx = cx - ((cx - view.tx) * k1) / k0;
  view.ty = cy - ((cy - view.ty) * k1) / k0;
  view.zoom = z1;
  renderAll();
}

function setMapMode(on) {
  mapMode = on;
  document.body.classList.toggle('map-mode', on);
  $('#btn-select-area').hidden = !on;
  $('#btn-apply-area').hidden = !on;
  $('#btn-map').textContent = on ? '✕ Karte schließen' : '🗺 Karte';
  if (on) {
    if (plan.map) {
      mapState.lat = plan.map.lat;
      mapState.lon = plan.map.lon;
      mapState.z = plan.map.z;
      mapSel = { nLat: plan.map.nLat, sLat: plan.map.sLat, wLon: plan.map.wLon, eLon: plan.map.eLon };
      if (plan.map.server) {
        tileServer = plan.map.server;
        const sel = $('#tile-server');
        if (sel) sel.value = tileServer;
      }
    }
    selectArmed = false;
    selDrag = null;
    probeTiles();
    renderMapMode();
  } else {
    selectArmed = false;
    selDrag = null;
    renderAll();
  }
}

function renderMapMode() {
  const W = svg.clientWidth || 900;
  const H = svg.clientHeight || 600;
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren();
  const layer = R.hSvg(R.h('g', { id: 'map-layer' }, MAP.mapTilesSpec(mapState, W, H, tileServer)));
  svg.appendChild(layer);
  tileStats = { ok: 0, err: 0, total: layer.childNodes.length };
  for (const img of layer.querySelectorAll('image')) {
    img.addEventListener('load', () => { tileStats.ok++; paintTileStats(); });
    img.addEventListener('error', () => { tileStats.err++; paintTileStats(); });
  }
  const ov = [];
  if (mapSel) ov.push(...MAP.mapSelectionSpec(mapState, mapSel, W, H));
  if (selDrag) {
    const x = Math.min(selDrag.sx, selDrag.cx);
    const y = Math.min(selDrag.sy, selDrag.cy);
    ov.push(R.h('rect', {
      x, y,
      width: Math.abs(selDrag.cx - selDrag.sx),
      height: Math.abs(selDrag.cy - selDrag.sy),
      fill: '#2563eb', 'fill-opacity': 0.12, stroke: '#2563eb', 'stroke-width': 2, 'stroke-dasharray': '6 4',
    }));
  }
  if (selectArmed) {
    ov.push(R.h('text', {
      x: W / 2, y: 24, 'text-anchor': 'middle', 'font-size': 14, 'font-family': 'sans-serif', fill: '#1e3a8a',
      'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 4,
    }, ['Fläche auf der Karte aufziehen… (Ziehen mit der Maus, Zoomen mit dem Mausrad)']));
  }
  if (tileProbeFailed) {
    ov.push(R.h('text', {
      x: W / 2, y: selectArmed ? 48 : 28, 'text-anchor': 'middle', 'font-size': 13, 'font-family': 'sans-serif', fill: '#b91c1c',
      'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 4,
    }, ['⚠ Kacheln konnten nicht geladen werden – Internetverbindung/Adblocker prüfen oder anderen Kachelserver oben wählen']));
  }
  ov.push(R.h('text', {
    id: 'tile-stats', x: 8, y: H - 24, 'font-size': 11, 'font-family': 'sans-serif', fill: '#333',
    'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3,
  }, [`Kacheln: 0/${tileStats.total} geladen`]));
  ov.push(MAP.mapAttributionSpec(W, H, MAP.tileAttribution(tileServer)));
  svg.appendChild(R.hSvg(R.h('g', { id: 'map-overlay', 'pointer-events': 'none' }, ov)));
  $('#btn-apply-area').disabled = !mapSel;
  updateStatus();
}

function mapZoomAt(cx, cy, dir) {
  const z0 = mapState.z;
  const z1 = M.clamp(z0 + dir, MAP.MIN_ZOOM, MAP.MAX_ZOOM);
  if (z1 === z0) return;
  const W = svg.clientWidth || 900;
  const H = svg.clientHeight || 600;
  const c0 = MAP.lonLatToTile(mapState.lon, mapState.lat, z0);
  const gx = c0.x + (cx - W / 2);
  const gy = c0.y + (cy - H / 2);
  const f = Math.pow(2, z1 - z0);
  const c1 = { x: gx * f - (cx - W / 2), y: gy * f - (cy - H / 2) };
  const ll = MAP.tileToLonLat(c1.x, c1.y, z1);
  mapState.lat = ll.lat;
  mapState.lon = ll.lon;
  mapState.z = z1;
  renderMapMode();
}

function mapPointerDown(e) {
  const r = svg.getBoundingClientRect();
  const sx = e.clientX - r.left;
  const sy = e.clientY - r.top;
  svg.setPointerCapture(e.pointerId);
  if (selectArmed) {
    selDrag = { sx, sy, cx: sx, cy: sy };
  } else {
    mapDrag = { sx, sy, lon: mapState.lon, lat: mapState.lat };
  }
}

function mapPointerMove(e) {
  const r = svg.getBoundingClientRect();
  const W = svg.clientWidth || 900;
  const H = svg.clientHeight || 600;
  const sx = e.clientX - r.left;
  const sy = e.clientY - r.top;
  if (selDrag) {
    selDrag.cx = sx;
    selDrag.cy = sy;
    renderMapMode();
    return;
  }
  if (mapDrag) {
    const c0 = MAP.lonLatToTile(mapDrag.lon, mapDrag.lat, mapState.z);
    const ll = MAP.tileToLonLat(c0.x - (sx - mapDrag.sx), c0.y - (sy - mapDrag.sy), mapState.z);
    mapState.lon = ll.lon;
    mapState.lat = ll.lat;
    renderMapMode();
    return;
  }
  const g = MAP.screenToGlobal(mapState, W, H, sx, sy);
  const ll = MAP.tileToLonLat(g.x, g.y, mapState.z);
  updateStatus(ll);
}

function mapPointerUp(e) {
  if (selDrag) {
    const r = svg.getBoundingClientRect();
    const W = svg.clientWidth || 900;
    const H = svg.clientHeight || 600;
    const g0 = MAP.screenToGlobal(mapState, W, H, selDrag.sx, selDrag.sy);
    const g1 = MAP.screenToGlobal(mapState, W, H, selDrag.cx, selDrag.cy);
    const ll0 = MAP.tileToLonLat(g0.x, g0.y, mapState.z);
    const ll1 = MAP.tileToLonLat(g1.x, g1.y, mapState.z);
    if (Math.abs(g1.x - g0.x) > 8 && Math.abs(g1.y - g0.y) > 8) {
      mapSel = {
        nLat: Math.max(ll0.lat, ll1.lat),
        sLat: Math.min(ll0.lat, ll1.lat),
        wLon: Math.min(ll0.lon, ll1.lon),
        eLon: Math.max(ll0.lon, ll1.lon),
      };
    }
    selDrag = null;
    selectArmed = false;
    renderMapMode();
  }
  mapDrag = null;
}

svg.addEventListener('pointerdown', (e) => {
  svg.focus();
  if (mapMode) {
    mapPointerDown(e);
    return;
  }
  const hp = e.target.closest ? e.target.closest('.handle') : null;
  if (hp) {
    drag = { mode: hp.getAttribute('data-handle') };
    dragSnapshot = M.serializePlan(plan);
    svg.setPointerCapture(e.pointerId);
    return;
  }
  const elNode = e.target.closest ? e.target.closest('g.element') : null;
  if (elNode) {
    selectionId = elNode.getAttribute('data-el-id');
    const el = M.getElement(plan, selectionId);
    const wpt = toWorld(e);
    drag = { mode: 'move', dx: el.x - wpt.x, dy: el.y - wpt.y };
    dragSnapshot = M.serializePlan(plan);
    svg.setPointerCapture(e.pointerId);
    renderAll();
    return;
  }
  if (placeType) {
    const wpt = toWorld(e);
    mutate(() => placeElementAt(placeType, wpt));
    return;
  }
  drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty };
  svg.setPointerCapture(e.pointerId);
});

svg.addEventListener('pointermove', (e) => {
  if (mapMode) {
    mapPointerMove(e);
    return;
  }
  if (!drag) {
    updateStatus(toWorld(e));
    return;
  }
  if (drag.mode === 'pan') {
    view.tx = drag.tx + (e.clientX - drag.sx);
    view.ty = drag.ty + (e.clientY - drag.sy);
    renderAll();
    return;
  }
  const el = selectionId ? M.getElement(plan, selectionId) : null;
  if (!el) return;
  const wpt = toWorld(e);
  if (drag.mode === 'move') {
    const rawX = wpt.x + drag.dx;
    const rawY = wpt.y + drag.dy;
    const js = isJurteType(el.type) ? M.jurteSnap(plan, el, rawX, rawY) : null;
    if (js) M.updateElement(plan, el.id, { x: js.x, y: js.y, rotation: js.rotation });
    else M.moveElement(plan, el.id, rawX, rawY);
  } else if (drag.mode === 'resize') {
    M.resizeElement(plan, el.id, Math.abs(wpt.x - el.x) * 2, Math.abs(wpt.y - el.y) * 2);
  } else if (drag.mode === 'rotate') {
    const ang = (Math.atan2(wpt.y - el.y, wpt.x - el.x) * 180) / Math.PI + 90;
    M.rotateElement(plan, el.id, ang);
  }
  renderAll();
});

svg.addEventListener('pointerup', () => {
  if (mapMode) {
    mapPointerUp();
    return;
  }
  if (drag && drag.mode !== 'pan' && dragSnapshot && M.serializePlan(plan) !== dragSnapshot) {
    history.push(dragSnapshot);
    autosave();
  }
  drag = null;
  dragSnapshot = null;
  renderAll();
});

svg.addEventListener('wheel', (e) => {
  e.preventDefault();
  const r = svg.getBoundingClientRect();
  const cx = e.clientX - r.left;
  const cy = e.clientY - r.top;
  const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
  if (mapMode) {
    mapZoomAt(cx, cy, e.deltaY < 0 ? 1 : -1);
  } else {
    zoomAt(cx, cy, factor);
  }
}, { passive: false });

svg.addEventListener('dblclick', (e) => {
  const elNode = e.target.closest ? e.target.closest('g.element') : null;
  if (elNode && !mapMode) {
    selectionId = elNode.getAttribute('data-el-id');
    renderAll();
    $('#prop-label').focus();
    $('#prop-label').select();
  }
});

svg.addEventListener('dragover', (e) => {
  e.preventDefault();
  if (e.dataTransfer) e.dataTransfer.dropEffect = 'copy';
});

svg.addEventListener('drop', (e) => {
  e.preventDefault();
  if (mapMode) return;
  const type = (e.dataTransfer && e.dataTransfer.getData('text/plain')) || placeType;
  if (type && SYMBOLS[type]) {
    const wpt = toWorld(e);
    mutate(() => placeElementAt(type, wpt));
    placeType = null;
    syncPlaceCursor();
  }
});

svg.addEventListener('contextmenu', (e) => {
  e.preventDefault();
  if (mapMode) {
    selectArmed = false;
    selDrag = null;
    renderMapMode();
  } else {
    placeType = null;
    syncPlaceCursor();
  }
});

window.addEventListener('keydown', (e) => {
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  const ctrl = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (selectionId && !mapMode) {
      e.preventDefault();
      mutate(() => {
        M.removeElement(plan, selectionId);
        selectionId = null;
      });
    }
  } else if (ctrl && key === 'z' && !e.shiftKey) {
    e.preventDefault();
    undo();
  } else if (ctrl && (key === 'y' || (key === 'z' && e.shiftKey))) {
    e.preventDefault();
    redo();
  } else if (ctrl && key === 'd') {
    e.preventDefault();
    if (selectionId && !mapMode) {
      mutate(() => {
        const c = M.duplicateElement(plan, selectionId);
        selectionId = c ? c.id : null;
      });
    }
  } else if (ctrl && key === 's') {
    e.preventDefault();
    saveJson();
  } else if (e.key === 'Escape') {
    if (mapMode) {
      selectArmed = false;
      selDrag = null;
      renderMapMode();
    } else {
      placeType = null;
      selectionId = null;
      syncPlaceCursor();
      renderAll();
    }
  } else if (e.key.startsWith('Arrow') && selectionId && !mapMode) {
    e.preventDefault();
    const el = M.getElement(plan, selectionId);
    if (!el) return;
    const step = e.shiftKey ? 1 : plan.gridSize;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    mutate(() => M.moveElement(plan, el.id, el.x + dx, el.y + dy));
  }
});

window.addEventListener('resize', () => {
  if (mapMode) renderMapMode(); else renderAll();
});

function renderPrint() {
  const { W, H, view: pv } = R.printView(plan, view.scale);
  R.renderInto(svg, plan, pv, W, H, { includeMap: true });
}

window.addEventListener('beforeprint', () => {
  if (!mapMode) renderPrint();
});

window.addEventListener('afterprint', () => {
  if (mapMode) renderMapMode(); else renderAll();
});

function saveJson() {
  const blob = new Blob([M.serializePlan(plan)], { type: 'application/json' });
  R.downloadBlob(blob, `${plan.name || 'aufbauplan'}.json`);
  toast('Plan als JSON gespeichert');
}

function bindLive(input, set) {
  let snapBefore = null;
  input.addEventListener('focus', () => { snapBefore = M.serializePlan(plan); });
  input.addEventListener('input', () => {
    set(input.value);
    if (mapMode) renderMapMode(); else renderAll();
    autosave();
  });
  input.addEventListener('change', () => {
    if (snapBefore && M.serializePlan(plan) !== snapBefore) history.push(snapBefore);
    snapBefore = null;
  });
}

function bindToolbar() {
  $('#btn-new').addEventListener('click', () => {
    if (!confirm('Neuen Plan erstellen? Ungespeicherte Änderungen gehen verloren.')) return;
    loadPlan(M.createPlan());
    fitView();
    toast('Neuer Plan');
  });
  $('#btn-example').addEventListener('click', async () => {
    try {
      const res = await fetch('examples/beispiel-lager.json');
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      loadPlan(M.deserializePlan(await res.json()));
      fitView();
      toast('Beispiel-Zeltlager geladen');
    } catch (err) {
      toast(`Beispiel konnte nicht geladen werden: ${err.message}`);
    }
  });
  $('#btn-open').addEventListener('click', () => $('#file-input').click());
  $('#file-input').addEventListener('change', async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      loadPlan(M.deserializePlan(await file.text()));
      fitView();
      toast(`„${plan.name}“ geöffnet`);
    } catch (err) {
      toast(`Fehler beim Öffnen: ${err.message}`);
    }
    e.target.value = '';
  });
  $('#btn-save').addEventListener('click', saveJson);
  $('#btn-plans').addEventListener('click', () => {
    renderPlansDialog();
    $('#plans-dialog').showModal();
  });
  $('#plans-save').addEventListener('click', () => {
    const name = $('#plans-name').value.trim() || plan.name;
    const plans = loadStoredPlans();
    plans[name] = M.serializePlan(plan);
    storePlans(plans);
    renderPlansDialog();
    toast(`„${name}“ im Browser gespeichert`);
  });
  $('#btn-png').addEventListener('click', async () => {
    try {
      const S = M.clamp(3200 / plan.width, 4, 30);
      const ex = R.buildExportSvg(plan, S);
      await R.exportPng(ex, `${plan.name || 'aufbauplan'}.png`);
      toast(plan.map ? 'PNG exportiert (ohne Hintergrundkarte – beim Drucken/PDF wird sie mit ausgegeben)' : 'PNG exportiert');
    } catch (err) {
      toast(`PNG-Export fehlgeschlagen: ${err.message}`);
    }
  });
  $('#btn-svg').addEventListener('click', () => {
    const S = M.clamp(1600 / plan.width, 3, 16);
    const ex = R.buildExportSvg(plan, S);
    R.downloadBlob(new Blob([R.svgToString(ex)], { type: 'image/svg+xml' }), `${plan.name || 'aufbauplan'}.svg`);
    toast(plan.map ? 'SVG exportiert (ohne Hintergrundkarte)' : 'SVG exportiert');
  });
  $('#btn-print').addEventListener('click', () => window.print());
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-redo').addEventListener('click', redo);
  $('#btn-map').addEventListener('click', () => setMapMode(!mapMode));
  $('#btn-select-area').addEventListener('click', () => {
    selectArmed = true;
    mapSel = null;
    renderMapMode();
    toast('Rechteck auf der Karte aufziehen');
  });
  $('#btn-apply-area').addEventListener('click', () => {
    if (!mapSel) return;
    const rect = MAP.selectionToPlanRect(mapSel, mapState.z, plan.gridSize, tileServer);
    mutate(() => {
      plan.width = rect.width;
      plan.height = rect.height;
      plan.map = rect.map;
    });
    setMapMode(false);
    fitView();
    toast(`Fläche übernommen: ${rect.width} m × ${rect.height} m – Karte liegt jetzt unter dem Plan`);
  });
  const serverSel = $('#tile-server');
  for (const [key, s] of Object.entries(MAP.TILE_SERVERS)) {
    const o = document.createElement('option');
    o.value = key;
    o.textContent = s.label;
    serverSel.appendChild(o);
  }
  try {
    const stored = localStorage.getItem(TILESERVER_KEY);
    if (stored && MAP.TILE_SERVERS[stored]) tileServer = stored;
  } catch { /* ignorieren */ }
  serverSel.value = tileServer;
  serverSel.addEventListener('change', () => {
    tileServer = serverSel.value;
    try { localStorage.setItem(TILESERVER_KEY, tileServer); } catch { /* ignorieren */ }
    probeTiles();
    if (mapMode) renderMapMode(); else renderAll();
  });
  $('#btn-clear-map').addEventListener('click', () => {
    mutate(() => { plan.map = null; });
    mapSel = null;
    if (mapMode) renderMapMode();
    toast('Hintergrundkarte entfernt');
  });
  $('#btn-zoom-in').addEventListener('click', () => {
    if (mapMode) { mapState.z = M.clamp(mapState.z + 1, MAP.MIN_ZOOM, MAP.MAX_ZOOM); renderMapMode(); }
    else zoomAt(svg.clientWidth / 2, svg.clientHeight / 2, 1.25);
  });
  $('#btn-zoom-out').addEventListener('click', () => {
    if (mapMode) { mapState.z = M.clamp(mapState.z - 1, MAP.MIN_ZOOM, MAP.MAX_ZOOM); renderMapMode(); }
    else zoomAt(svg.clientWidth / 2, svg.clientHeight / 2, 1 / 1.25);
  });
  $('#btn-zoom-fit').addEventListener('click', () => {
    if (mapMode) {
      if (plan.map) { mapState.lat = plan.map.lat; mapState.lon = plan.map.lon; mapState.z = plan.map.z; }
      renderMapMode();
    } else fitView();
  });
  $('#chk-grid').addEventListener('change', (e) => mutate(() => { plan.showGrid = e.target.checked; }));
  $('#chk-legend').addEventListener('change', (e) => mutate(() => { plan.overlays.legend = e.target.checked; }));
  $('#chk-compass').addEventListener('change', (e) => mutate(() => { plan.overlays.compass = e.target.checked; }));
  $('#chk-scalebar').addEventListener('change', (e) => mutate(() => { plan.overlays.scaleBar = e.target.checked; }));
  $('#chk-title').addEventListener('change', (e) => mutate(() => { plan.overlays.title = e.target.checked; }));
  $('#grid-size').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (Number.isFinite(v) && v > 0) mutate(() => { plan.gridSize = M.clamp(v, 0.5, 50); });
  });
  $('#plan-w').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (Number.isFinite(v)) mutate(() => { plan.width = M.clamp(v, 20, 4000); });
  });
  $('#plan-h').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (Number.isFinite(v)) mutate(() => { plan.height = M.clamp(v, 20, 4000); });
  });

  bindLive($('#meta-title'), (v) => { plan.meta.title = v; });
  bindLive($('#meta-event'), (v) => { plan.meta.event = v; });
  bindLive($('#meta-date'), (v) => { plan.meta.date = v; });
  bindLive($('#meta-author'), (v) => { plan.meta.author = v; });
  bindLive($('#plan-name'), (v) => { plan.name = v; syncToolbar(); });

  bindLive($('#prop-label'), (v) => {
    if (selectionId) M.updateElement(plan, selectionId, { label: v });
  });
  bindLive($('#prop-color'), (v) => {
    if (selectionId) M.updateElement(plan, selectionId, { color: v });
  });
  $('#prop-w').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (selectionId && Number.isFinite(v)) mutate(() => M.updateElement(plan, selectionId, { w: M.clamp(v, M.MIN_SIZE, 4000) }));
  });
  $('#prop-h').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (selectionId && Number.isFinite(v)) mutate(() => M.updateElement(plan, selectionId, { h: M.clamp(v, M.MIN_SIZE, 4000) }));
  });
  $('#prop-rot').addEventListener('change', (e) => {
    const v = parseFloat(e.target.value);
    if (selectionId && Number.isFinite(v)) mutate(() => M.rotateElement(plan, selectionId, v));
  });
  $('#prop-label').addEventListener('focus', () => { $('#prop-label')._snap = M.serializePlan(plan); });
  $('#prop-label').addEventListener('change', function () {
    if (this._snap && M.serializePlan(plan) !== this._snap) history.push(this._snap);
    this._snap = null;
  });
  $('#prop-color').addEventListener('focus', () => { $('#prop-color')._snap = M.serializePlan(plan); });
  $('#prop-color').addEventListener('change', function () {
    if (this._snap && M.serializePlan(plan) !== this._snap) history.push(this._snap);
    this._snap = null;
  });
  $('#btn-dup').addEventListener('click', () => {
    if (!selectionId) return;
    mutate(() => {
      const c = M.duplicateElement(plan, selectionId);
      selectionId = c ? c.id : null;
    });
  });
  $('#btn-del').addEventListener('click', () => {
    if (!selectionId) return;
    mutate(() => {
      M.removeElement(plan, selectionId);
      selectionId = null;
    });
  });
}

function loadStoredPlans() {
  try { return JSON.parse(localStorage.getItem(PLANS_KEY) || '{}'); } catch { return {}; }
}

function storePlans(p) {
  try { localStorage.setItem(PLANS_KEY, JSON.stringify(p)); } catch { /* ignorieren */ }
}

function renderPlansDialog() {
  $('#plans-name').value = plan.name;
  const ul = $('#plans-list');
  ul.innerHTML = '';
  const plans = loadStoredPlans();
  const names = Object.keys(plans);
  if (!names.length) {
    const li = document.createElement('li');
    li.textContent = 'Noch keine Pläne gespeichert.';
    ul.appendChild(li);
  }
  for (const name of names) {
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'list-row';
    b.textContent = name;
    b.addEventListener('click', () => {
      try {
        loadPlan(M.deserializePlan(plans[name]));
        fitView();
        $('#plans-dialog').close();
        toast(`„${name}“ geladen`);
      } catch (err) {
        toast(`Fehler: ${err.message}`);
      }
    });
    const del = document.createElement('button');
    del.type = 'button';
    del.textContent = '✕';
    del.title = 'Löschen';
    del.addEventListener('click', () => {
      const p = loadStoredPlans();
      delete p[name];
      storePlans(p);
      renderPlansDialog();
    });
    li.append(b, del);
    ul.appendChild(li);
  }
}

function init() {
  window.addEventListener('error', (e) => toast(`JS-Fehler: ${e.message}`));
  window.addEventListener('unhandledrejection', (e) => toast(`Fehler: ${(e.reason && e.reason.message) || e.reason}`));
  buildPalette();
  bindToolbar();
  let loaded = false;
  try {
    const auto = localStorage.getItem(AUTOSAVE_KEY);
    if (auto) {
      loadPlan(M.deserializePlan(auto));
      loaded = true;
    }
  } catch { /* Autosave beschädigt */ }
  if (!loaded) loadPlan(M.createPlan());
  fitView();
  toast('Tipp: „Beispiel“ lädt ein fertiges Zeltlager – „🗺 Karte“ wählt die Fläche auf OpenStreetMap aus');
}

init();
