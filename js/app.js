import { SYMBOLS, CATEGORIES, isJurteType, jurteCorners, jurteSideLength } from './symbols.js';
import { isPlaneType } from './model.js';
import { fmt } from './spec.js';
import { execCommand } from './commands.js';
import { buildPlanPdf } from './pdf.js';
import * as M from './model.js';
import * as R from './render.js';

const $ = (s) => document.querySelector(s);
const svg = $('#canvas');

const AUTOSAVE_KEY = 'dodekagon:autosave';
const PLANS_KEY = 'dodekagon:plans';

let plan = M.createPlan();
let view = { scale: 14, zoom: 1, tx: 60, ty: 60, textPx: 14 };
let viewMode = 'plan';
let selectionId = null;
let selectedIds = [];
let placeType = null;
let snapMarker = null;
let measureMode = false;
let measurePts = [];
let measureLine = null;
let fangOn = true;
let orthoOn = false;
let spaceDown = false;
let mouseScreen = null;
const history = new M.History();
let drag = null;
let dragSnapshot = null;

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
  selectedIds = [];
  placeType = null;
  history.clear();
  history.push(M.serializePlan(plan));
  renderAll();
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
  if (isPlaneType(type)) {
    const jurte = M.nearestJurte(plan, wpt.x, wpt.y);
    if (!jurte) {
      toast('Seitenplane: bitte auf eine vorhandene Jurte klicken');
      return;
    }
    const el = M.addPlane(plan, type, jurte, wpt.x, wpt.y);
    selectionId = el.id;
    selectedIds = [el.id];
    return;
  }
  const el = M.addElement(plan, type, wpt);
  if (fangOn && isJurteType(el.type)) {
    const js = M.jurteSnap(plan, el, el.x, el.y);
    if (js) {
      M.updateElement(plan, el.id, { x: js.x, y: js.y, rotation: js.rotation });
      snapMarker = js.marker || null;
    }
  }
  selectionId = el.id;
  selectedIds = [el.id];
}

function renderAll() {
  if (viewMode === 'plan') {
    R.renderApp(svg, plan, view, { layers: plan.layers, selectionId });
    drawHandles();
    drawSnapMarker();
    drawMeasure();
    drawSelRect();
    drawCrosshair();
    renderRulers();
    $('#zoom-label').textContent = `${Math.round(view.zoom * 100)} %`;
  } else {
    const sel = selectionId ? M.getElement(plan, selectionId) : null;
    const jurte = sel && isJurteType(sel.type) ? sel : plan.elements.find((e) => isJurteType(e.type));
    R.renderSpecial(svg, viewMode, jurte, plan, svg.clientWidth || 900, svg.clientHeight || 600);
    $('#zoom-label').textContent = viewMode === 'side' ? 'Seitenansicht' : 'Explosion';
  }
  updateProps();
  renderOverview();
  renderList();
  updateStatus();
}

function renderOverview() {
  const div = $('#overview');
  div.innerHTML = '';
  const stats = M.jurteStats(plan);
  const total = document.createElement('div');
  total.className = 'overview-total';
  total.textContent = `${plan.elements.length} Element(e) · ${stats.count} Jurte(n) · Fläche ${plan.width} × ${plan.height} m`;
  div.appendChild(total);
  if (stats.count) {
    const row = document.createElement('div');
    row.className = 'overview-row';
    row.textContent = `Stangen: ${stats.eckstangen} Eck- · ${stats.mittelstangen} Mittel- · ${stats.dachstangen} Dachlatten`;
    div.appendChild(row);
    const row2 = document.createElement('div');
    row2.className = 'overview-row';
    row2.textContent = `Fläche ${fmt(stats.flaeche, 1)} m² · ≈ ${stats.personenSitzen} Pers. sitzend / ${stats.personenSchlafen} schlafend · ${stats.connections} Verb.`;
    div.appendChild(row2);
    const liste = M.stueckliste(plan);
    if (liste.length) {
      const sub = document.createElement('div');
      sub.className = 'overview-sub';
      sub.textContent = 'Stückliste (Jurtenland-Wiki):';
      div.appendChild(sub);
      const ul = document.createElement('ul');
      ul.className = 'stueckliste';
      for (const line of liste) {
        const li = document.createElement('li');
        li.textContent = line;
        ul.appendChild(li);
      }
      div.appendChild(ul);
    }
    if (stats.planes) {
      const rowP = document.createElement('div');
      rowP.className = 'overview-row jurte';
      rowP.textContent = `Seitenplanen: ${stats.planes} (davon ${stats.doppelplanen} Doppel) · ${fmt(stats.planeArea, 1)} m² Plane`;
      div.appendChild(rowP);
    }
    if (stats.bbox) {
      const row3 = document.createElement('div');
      row3.className = 'overview-row';
      row3.textContent = `Ausdehnung: ${fmt(stats.bbox.w, 1)} × ${fmt(stats.bbox.h, 1)} m`;
      div.appendChild(row3);
    }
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
      const n = jurteCorners(j.type);
      const side = jurteSideLength(j.type, j.w, j.h);
      row.textContent = `${SYMBOLS[j.type].label} – ${n} Stangen · Seite ≈ ${fmt(side, 2)} m${j.label && j.label !== SYMBOLS[j.type].label ? ` – ${j.label}` : ''}`;
      div.appendChild(row);
    }
  }
  const others = plan.elements.filter((e) => !isJurteType(e.type));
  if (others.length) {
    const sub = document.createElement('div');
    sub.className = 'overview-sub';
    sub.textContent = 'Markierungen:';
    div.appendChild(sub);
    const counts = {};
    for (const el of others) counts[el.type] = (counts[el.type] || 0) + 1;
    for (const [type, n] of Object.entries(counts)) {
      const row = document.createElement('div');
      row.className = 'overview-row';
      row.textContent = `${n}× ${SYMBOLS[type] ? SYMBOLS[type].label : type}`;
      div.appendChild(row);
    }
  }
}

function drawHandles() {
  const old = svg.querySelector('#handles');
  if (old) old.remove();
  const el = selectionId ? M.getElement(plan, selectionId) : null;
  if (!el) return;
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

function drawSnapMarker() {
  const old = svg.querySelector('#snap-marker');
  if (old) old.remove();
  if (!snapMarker) return;
  const k = view.scale * view.zoom;
  const x = view.tx + snapMarker.x * k;
  const y = view.ty + snapMarker.y * k;
  const s = 9;
  const g = R.hSvg(R.h('g', { id: 'snap-marker', 'pointer-events': 'none' }));
  g.appendChild(R.hSvg(R.h('polygon', { points: `${x},${y - s} ${x + s},${y} ${x},${y + s} ${x - s},${y}`, fill: '#f59e0b', stroke: '#b45309', 'stroke-width': 1.5 })));
  svg.appendChild(g);
}

function drawMeasure() {
  const old = svg.querySelector('#measure-line');
  if (old) old.remove();
  if (!measureLine) return;
  const k = view.scale * view.zoom;
  const a = { x: view.tx + measureLine.a.x * k, y: view.ty + measureLine.a.y * k };
  const b = { x: view.tx + measureLine.b.x * k, y: view.ty + measureLine.b.y * k };
  const g = R.hSvg(R.h('g', { id: 'measure-line', 'pointer-events': 'none' }));
  g.appendChild(R.hSvg(R.h('line', { x1: a.x, y1: a.y, x2: b.x, y2: b.y })));
  g.appendChild(R.hSvg(R.h('text', { x: (a.x + b.x) / 2 + 6, y: (a.y + b.y) / 2 - 6 }, [`${fmt(measureLine.dist, 2)} m`])));
  svg.appendChild(g);
}

function renderRulers() {
  const rx = $('#ruler-x-svg');
  const ry = $('#ruler-y-svg');
  if (!rx || !ry) return;
  rx.replaceChildren();
  ry.replaceChildren();
  if (viewMode !== 'plan' || plan.showGrid === false || plan.gridSize <= 0) return;
  const wrap = $('#canvas-wrap');
  const W = wrap.clientWidth || 900;
  const H = wrap.clientHeight || 600;
  rx.setAttribute('width', W);
  rx.setAttribute('height', 16);
  ry.setAttribute('width', 16);
  ry.setAttribute('height', H);
  const NS = R.SVGNS;
  const mk = (parent, tag, attrs, text) => {
    const e = document.createElementNS(NS, tag);
    for (const [a, b] of Object.entries(attrs)) e.setAttribute(a, String(b));
    if (text !== undefined) e.textContent = text;
    parent.appendChild(e);
    return e;
  };
  const k = view.scale * view.zoom;
  const g = plan.gridSize;
  const xStart = Math.ceil(-view.tx / k / g) * g;
  for (let x = xStart; ; x += g) {
    const px = view.tx + x * k;
    if (px > W) break;
    if (px < -1) continue;
    const major = Math.round(x / g) % 5 === 0;
    mk(rx, 'line', { x1: px, y1: major ? 3 : 9, x2: px, y2: 16, stroke: '#8a8f98', 'stroke-width': 1 });
    if (major) mk(rx, 'text', { x: px + 2, y: 10, 'font-size': 8, fill: '#8a8f98', 'font-family': 'ui-monospace, monospace' }, String(Math.round(x)));
  }
  const yStart = Math.ceil(-view.ty / k / g) * g;
  for (let y = yStart; ; y += g) {
    const py = view.ty + y * k;
    if (py > H) break;
    if (py < -1) continue;
    const major = Math.round(y / g) % 5 === 0;
    mk(ry, 'line', { x1: major ? 3 : 9, y1: py, x2: 16, y2: py, stroke: '#8a8f98', 'stroke-width': 1 });
    if (major) {
      const t = mk(ry, 'text', { x: 1, y: py - 2, 'font-size': 8, fill: '#8a8f98', 'font-family': 'ui-monospace, monospace' }, String(Math.round(y)));
      t.setAttribute('transform', `rotate(-90 8 ${py})`);
    }
  }
}

function drawCrosshair() {
  let g = svg.querySelector('#crosshair');
  if (!g) {
    g = R.hSvg(R.h('g', { id: 'crosshair', 'pointer-events': 'none', display: 'none' }, [
      R.h('line', { class: 'ch-x', stroke: 'rgba(37,99,235,0.4)', 'stroke-width': 1 }),
      R.h('line', { class: 'ch-y', stroke: 'rgba(37,99,235,0.4)', 'stroke-width': 1 }),
    ]));
    svg.appendChild(g);
  }
  if (viewMode !== 'plan' || !mouseScreen) {
    g.setAttribute('display', 'none');
    return;
  }
  g.removeAttribute('display');
  const W = svg.clientWidth || 900;
  const H = svg.clientHeight || 600;
  const lx = g.querySelector('.ch-x');
  const ly = g.querySelector('.ch-y');
  lx.setAttribute('x1', 0); lx.setAttribute('x2', W);
  lx.setAttribute('y1', mouseScreen.y); lx.setAttribute('y2', mouseScreen.y);
  ly.setAttribute('x1', mouseScreen.x); ly.setAttribute('x2', mouseScreen.x);
  ly.setAttribute('y1', 0); ly.setAttribute('y2', H);
}

function drawSelRect() {
  const old = svg.querySelector('#sel-rect');
  if (old) old.remove();
  if (!drag || drag.mode !== 'select' || viewMode !== 'plan') return;
  const r = svg.getBoundingClientRect();
  const x = Math.min(drag.sx, drag.cx) - r.left;
  const y = Math.min(drag.sy, drag.cy) - r.top;
  const w = Math.abs(drag.cx - drag.sx);
  const h = Math.abs(drag.cy - drag.sy);
  const g = R.hSvg(R.h('g', { id: 'sel-rect', 'pointer-events': 'none' }));
  g.appendChild(R.hSvg(R.h('rect', { x, y, width: w, height: h, fill: 'rgba(37,99,235,0.08)', stroke: '#2563eb', 'stroke-width': 1, 'stroke-dasharray': '4 3' })));
  svg.appendChild(g);
}

function toggleMeasure(on) {
  measureMode = on === undefined ? !measureMode : on;
  if (!measureMode) {
    measurePts = [];
    measureLine = null;
  }
  $('#btn-measure').classList.toggle('active', measureMode);
  toast(measureMode ? 'Messen: zwei Punkte auf der Fläche klicken' : 'Messmodus beendet');
  renderAll();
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
  svg.classList.toggle('placing', !!placeType);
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
  $('#prop-super-row').hidden = !isJ;
  if (isJ) {
    $('#prop-super').checked = el.super === true;
    const n = jurteCorners(el.type);
    const side = jurteSideLength(el.type, el.w, el.h);
    $('#prop-jurte').textContent = `${n} Eckstangen · Ø ${Math.min(el.w, el.h)} m · Seite ≈ ${fmt(side, 2)} m`;
  }
  const isP = isPlaneType(el.type);
  $('#prop-plane-row').hidden = !isP;
  $('#prop-plane-side-row').hidden = !isP;
  if (isP) {
    const parent = el.jurteId ? M.getElement(plan, el.jurteId) : null;
    const n = parent && isJurteType(parent.type) ? jurteCorners(parent.type) : 0;
    setIfNotActive('#prop-side', (el.side || 0) + 1);
    setIfNotActive('#prop-depth', el.depth || 1.5);
    $('#prop-plane-info').textContent = parent ? `an ${SYMBOLS[parent.type].label} (${n} Seiten)` : 'Jurte fehlt';
  }
}

function renderList() {
  const ul = $('#element-list');
  ul.innerHTML = '';
  for (let i = plan.elements.length - 1; i >= 0; i--) {
    const el = plan.elements[i];
    const li = document.createElement('li');
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'list-row' + (selectedIds.includes(el.id) ? ' active' : '');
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
  posEl.textContent = pos ? `x ${fmt(pos.x, 1)} m · y ${fmt(pos.y, 1)} m` : '';
  const el = selectionId ? M.getElement(plan, selectionId) : null;
  const fang = `Fang: ${fangOn ? 'an' : 'aus'} · Raster ${fmt(plan.gridSize, 1)} m`;
  if (selectedIds.length > 1) {
    selEl.textContent = `${selectedIds.length} ausgewählt · ${fang}`;
  } else {
    selEl.textContent = el ? `${SYMBOLS[el.type]?.label || el.type}${el.label ? ` – ${el.label}` : ''} (${el.w} × ${el.h} m) · ${fang}` : `${plan.elements.length} Elemente · ${fang}`;
  }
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
  $('#chk-scalebar').checked = plan.overlays.scaleBar !== false;
  $('#chk-title').checked = plan.overlays.title !== false;
  $('#chk-layer-planen').checked = plan.layers.planes !== false;
  $('#chk-layer-verbindungen').checked = plan.layers.connections !== false;
  $('#chk-layer-bemassung').checked = plan.layers.dims !== false;
  $('#chk-layer-label').checked = plan.layers.labels !== false;
  $('#view-mode').value = viewMode;
  syncModeButtons();
  document.title = `${plan.name} – Dodekagon CAD`;
}

function syncModeButtons() {
  const mr = $('#mode-raster');
  const mf = $('#mode-fang');
  const mo = $('#mode-ortho');
  if (mr) mr.classList.toggle('on', plan.showGrid !== false);
  if (mf) mf.classList.toggle('on', fangOn);
  if (mo) mo.classList.toggle('on', orthoOn);
}

function fitView() {
  if (viewMode !== 'plan') return;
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
  if (viewMode !== 'plan') return;
  const z1 = M.clamp(view.zoom * factor, 0.15, 6);
  const k0 = view.scale * view.zoom;
  const k1 = view.scale * z1;
  view.tx = cx - ((cx - view.tx) * k1) / k0;
  view.ty = cy - ((cy - view.ty) * k1) / k0;
  view.zoom = z1;
  renderAll();
}

svg.addEventListener('auxclick', (e) => e.preventDefault());

svg.addEventListener('pointerdown', (e) => {
  svg.focus();
  if (measureMode && viewMode === 'plan') {
    const wpt = toWorld(e);
    measurePts.push(wpt);
    if (measurePts.length >= 2) {
      const [a, b] = measurePts.slice(-2);
      measureLine = { a, b, dist: Math.hypot(b.x - a.x, b.y - a.y) };
      toast(`Abstand: ${fmt(measureLine.dist, 2)} m`);
      measurePts = [b];
    }
    renderAll();
    return;
  }
  snapMarker = null;
  if (e.button === 1 || spaceDown) {
    drag = { mode: 'pan', sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty };
    svg.setPointerCapture(e.pointerId);
    e.preventDefault();
    return;
  }
  const hp = e.target.closest ? e.target.closest('.handle') : null;
  if (hp) {
    drag = { mode: hp.getAttribute('data-handle') };
    dragSnapshot = M.serializePlan(plan);
    svg.setPointerCapture(e.pointerId);
    return;
  }
  if (placeType && isPlaneType(placeType)) {
    mutate(() => placeElementAt(placeType, toWorld(e)));
    placeType = null;
    syncPlaceCursor();
    return;
  }
  const elNode = e.target.closest ? e.target.closest('g.element') : null;
  if (elNode) {
    const id = elNode.getAttribute('data-el-id');
    if (e.shiftKey) {
      if (selectedIds.includes(id)) selectedIds = selectedIds.filter((x) => x !== id);
      else selectedIds.push(id);
    } else {
      selectedIds = [id];
    }
    selectionId = selectedIds[selectedIds.length - 1] || null;
    const el = selectionId ? M.getElement(plan, selectionId) : null;
    if (el && !isPlaneType(el.type)) {
      const wpt = toWorld(e);
      const base = {};
      for (const sid of selectedIds) {
        const x = M.getElement(plan, sid);
        if (x) base[sid] = { x: x.x, y: x.y };
      }
      drag = { mode: 'move', startW: wpt, base };
      dragSnapshot = M.serializePlan(plan);
      svg.setPointerCapture(e.pointerId);
    }
    renderAll();
    return;
  }
  if (placeType) {
    mutate(() => placeElementAt(placeType, toWorld(e)));
    return;
  }
  drag = { mode: 'select', sx: e.clientX, sy: e.clientY, cx: e.clientX, cy: e.clientY };
  svg.setPointerCapture(e.pointerId);
});

svg.addEventListener('pointermove', (e) => {
  const r = svg.getBoundingClientRect();
  mouseScreen = { x: e.clientX - r.left, y: e.clientY - r.top };
  if (!drag) {
    updateStatus(toWorld(e));
    drawCrosshair();
    return;
  }
  if (drag.mode === 'pan') {
    view.tx = drag.tx + (e.clientX - drag.sx);
    view.ty = drag.ty + (e.clientY - drag.sy);
    renderAll();
    return;
  }
  if (drag.mode === 'select') {
    drag.cx = e.clientX;
    drag.cy = e.clientY;
    renderAll();
    return;
  }
  const el = selectionId ? M.getElement(plan, selectionId) : null;
  if (!el) return;
  const wpt = toWorld(e);
  if (drag.mode === 'move') {
    let dx = wpt.x - drag.startW.x;
    let dy = wpt.y - drag.startW.y;
    if (e.shiftKey || orthoOn) {
      if (Math.abs(dx) > Math.abs(dy)) dy = 0;
      else dx = 0;
    }
    const primary = M.getElement(plan, selectionId);
    let rot = null;
    if (fangOn && primary && isJurteType(primary.type)) {
      const rawX = drag.base[selectionId].x + dx;
      const rawY = drag.base[selectionId].y + dy;
      const js = M.jurteSnap(plan, primary, rawX, rawY);
      if (js) {
        dx = js.x - drag.base[selectionId].x;
        dy = js.y - drag.base[selectionId].y;
        rot = js.rotation;
        snapMarker = js.marker || null;
      } else {
        snapMarker = null;
      }
    } else {
      snapMarker = null;
    }
    for (const sid of Object.keys(drag.base)) {
      const b = drag.base[sid];
      const cur = M.getElement(plan, sid);
      if (!cur || isPlaneType(cur.type)) continue;
      const nx = b.x + dx;
      const ny = b.y + dy;
      if (sid === selectionId && fangOn && isJurteType(cur.type)) {
        const js = M.jurteSnap(plan, cur, nx, ny);
        if (js) M.updateElement(plan, sid, { x: js.x, y: js.y, rotation: js.rotation });
        else M.moveElement(plan, sid, nx, ny);
      } else {
        M.moveElement(plan, sid, nx, ny);
      }
    }
    if (rot !== null) M.updateElement(plan, selectionId, { rotation: rot });
  } else if (drag.mode === 'resize') {
    M.resizeElement(plan, el.id, Math.abs(wpt.x - el.x) * 2, Math.abs(wpt.y - el.y) * 2);
  } else if (drag.mode === 'rotate') {
    const ang = (Math.atan2(wpt.y - el.y, wpt.x - el.x) * 180) / Math.PI + 90;
    M.rotateElement(plan, el.id, ang);
  }
  renderAll();
});

svg.addEventListener('pointerup', () => {
  if (drag && drag.mode === 'select') {
    const a = toWorld({ clientX: drag.sx, clientY: drag.sy });
    const b = toWorld({ clientX: drag.cx, clientY: drag.cy });
    const x0 = Math.min(a.x, b.x);
    const x1 = Math.max(a.x, b.x);
    const y0 = Math.min(a.y, b.y);
    const y1 = Math.max(a.y, b.y);
    selectedIds = plan.elements
      .filter((el) => el.x >= x0 && el.x <= x1 && el.y >= y0 && el.y <= y1)
      .map((el) => el.id);
    selectionId = selectedIds[selectedIds.length - 1] || null;
  }
  if (drag && drag.mode !== 'pan' && drag.mode !== 'select' && dragSnapshot && M.serializePlan(plan) !== dragSnapshot) {
    history.push(dragSnapshot);
    autosave();
  }
  drag = null;
  dragSnapshot = null;
  renderAll();
});

svg.addEventListener('pointerleave', () => {
  mouseScreen = null;
  drawCrosshair();
});

svg.addEventListener('wheel', (e) => {
  if (viewMode !== 'plan') return;
  e.preventDefault();
  const r = svg.getBoundingClientRect();
  zoomAt(e.clientX - r.left, e.clientY - r.top, e.deltaY < 0 ? 1.12 : 1 / 1.12);
}, { passive: false });

svg.addEventListener('dblclick', (e) => {
  const elNode = e.target.closest ? e.target.closest('g.element') : null;
  if (elNode) {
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
  placeType = null;
  syncPlaceCursor();
});

window.addEventListener('keydown', (e) => {
  if (e.key === '/' && !(e.target && e.target.tagName === 'INPUT')) {
    e.preventDefault();
    $('#cmdline').focus();
    return;
  }
  const t = e.target;
  if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
  const ctrl = e.ctrlKey || e.metaKey;
  const key = e.key.toLowerCase();
  if (e.key === ' ') {
    spaceDown = true;
    e.preventDefault();
    return;
  }
  if (e.key === 'Escape' && measureMode) {
    toggleMeasure(false);
    return;
  }
  if (e.key === 'Delete' || e.key === 'Backspace') {
    if (selectedIds.length) {
      e.preventDefault();
      mutate(() => {
        for (const id of [...selectedIds]) M.removeElement(plan, id);
        selectedIds = [];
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
    if (selectedIds.length) {
      mutate(() => {
        selectedIds = selectedIds.map((id) => {
          const c = M.duplicateElement(plan, id);
          return c ? c.id : id;
        });
        selectionId = selectedIds[selectedIds.length - 1] || null;
      });
    }
  } else if (ctrl && key === 's') {
    e.preventDefault();
    saveJson();
  } else if (e.key === 'Escape') {
    placeType = null;
    selectionId = null;
    selectedIds = [];
    snapMarker = null;
    if (measureMode) toggleMeasure(false);
    syncPlaceCursor();
    renderAll();
  } else if (e.key.startsWith('Arrow') && selectedIds.length) {
    e.preventDefault();
    const step = e.shiftKey ? 1 : plan.gridSize;
    const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
    const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
    mutate(() => {
      for (const id of selectedIds) {
        const el = M.getElement(plan, id);
        if (el) M.moveElement(plan, id, el.x + dx, el.y + dy);
      }
    });
  }
});

window.addEventListener('keyup', (e) => {
  if (e.key === ' ') spaceDown = false;
});

window.addEventListener('resize', () => renderAll());

function renderPrint() {
  const { W, H, view: pv } = R.printView(plan, view.scale);
  R.renderInto(svg, plan, pv, W, H, { layers: plan.layers, selectionId });
}

window.addEventListener('beforeprint', renderPrint);
window.addEventListener('afterprint', renderAll);

function saveJson() {
  const blob = new Blob([M.serializePlan(plan)], { type: 'application/json' });
  R.downloadBlob(blob, `${plan.name || 'jurten-konstruktion'}.json`);
  toast('Konstruktion als JSON gespeichert');
}

function bindLive(input, set) {
  let snapBefore = null;
  input.addEventListener('focus', () => { snapBefore = M.serializePlan(plan); });
  input.addEventListener('input', () => {
    set(input.value);
    renderAll();
    autosave();
  });
  input.addEventListener('change', () => {
    if (snapBefore && M.serializePlan(plan) !== snapBefore) history.push(snapBefore);
    snapBefore = null;
  });
}

function bindToolbar() {
  $('#btn-new').addEventListener('click', () => {
    if (!confirm('Neue Konstruktion erstellen? Ungespeicherte Änderungen gehen verloren.')) return;
    loadPlan(M.createPlan());
    fitView();
    toast('Neue Jurten-Konstruktion');
  });
  $('#btn-example').addEventListener('click', () => loadExample());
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
  $('#btn-pdf').addEventListener('click', () => {
    try {
      const bytes = buildPlanPdf(plan, { selectionId, layers: plan.layers });
      R.downloadBlob(new Blob([bytes], { type: 'application/pdf' }), `${plan.name || 'jurten-konstruktion'}.pdf`);
      toast('Druckfertige PDF (DIN A4) exportiert');
    } catch (err) {
      toast(`PDF-Export fehlgeschlagen: ${err.message}`);
    }
  });
  $('#btn-print').addEventListener('click', () => window.print());
  $('#btn-measure').addEventListener('click', () => toggleMeasure());
  $('#btn-undo').addEventListener('click', undo);
  $('#btn-redo').addEventListener('click', redo);
  $('#btn-zoom-in').addEventListener('click', () => zoomAt(svg.clientWidth / 2, svg.clientHeight / 2, 1.25));
  $('#btn-zoom-out').addEventListener('click', () => zoomAt(svg.clientWidth / 2, svg.clientHeight / 2, 1 / 1.25));
  $('#btn-zoom-fit').addEventListener('click', fitView);
  $('#chk-scalebar').addEventListener('change', (e) => mutate(() => { plan.overlays.scaleBar = e.target.checked; }));
  $('#chk-title').addEventListener('change', (e) => mutate(() => { plan.overlays.title = e.target.checked; }));
  $('#view-mode').addEventListener('change', (e) => {
    viewMode = e.target.value;
    renderAll();
    const sel = selectionId ? M.getElement(plan, selectionId) : null;
    if (viewMode !== 'plan' && !(sel && isJurteType(sel.type)) && !plan.elements.some((x) => isJurteType(x.type))) {
      toast('Seitenansicht/Explosion brauchen eine Jurte – zuerst platzieren oder auswählen');
    }
  });
  const layerHandler = (key) => (e) => {
    plan.layers[key] = e.target.checked;
    renderAll();
    autosave();
  };
  $('#chk-layer-planen').addEventListener('change', layerHandler('planes'));
  $('#chk-layer-verbindungen').addEventListener('change', layerHandler('connections'));
  $('#chk-layer-bemassung').addEventListener('change', layerHandler('dims'));
  $('#chk-layer-label').addEventListener('change', layerHandler('labels'));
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
  $('#prop-super').addEventListener('change', (e) => {
    const el = selectionId ? M.getElement(plan, selectionId) : null;
    if (el && isJurteType(el.type)) mutate(() => M.updateElement(plan, el.id, { super: e.target.checked }));
  });
  $('#prop-side').addEventListener('change', (e) => {
    const el = selectionId ? M.getElement(plan, selectionId) : null;
    const v = parseInt(e.target.value, 10);
    if (el && isPlaneType(el.type) && Number.isFinite(v)) {
      mutate(() => {
        const parent = el.jurteId ? M.getElement(plan, el.jurteId) : null;
        const n = parent && isJurteType(parent.type) ? jurteCorners(parent.type) : 1;
        M.updateElement(plan, el.id, { side: ((Math.min(Math.max(v, 1), n) - 1) % n + n) % n });
      });
    }
  });
  $('#prop-depth').addEventListener('change', (e) => {
    const el = selectionId ? M.getElement(plan, selectionId) : null;
    const v = parseFloat(e.target.value);
    if (el && isPlaneType(el.type) && Number.isFinite(v)) mutate(() => M.updateElement(plan, el.id, { depth: M.clamp(v, 0.5, 5) }));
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
    if (!selectedIds.length) return;
    mutate(() => {
      selectedIds = selectedIds.map((id) => {
        const c = M.duplicateElement(plan, id);
        return c ? c.id : id;
      });
      selectionId = selectedIds[selectedIds.length - 1] || null;
    });
  });
  $('#btn-del').addEventListener('click', () => {
    if (!selectedIds.length) return;
    mutate(() => {
      for (const id of [...selectedIds]) M.removeElement(plan, id);
      selectedIds = [];
      selectionId = null;
    });
  });
  $('#mode-raster').addEventListener('click', () => {
    mutate(() => { plan.showGrid = plan.showGrid === false; });
    syncModeButtons();
  });
  $('#mode-fang').addEventListener('click', () => {
    fangOn = !fangOn;
    syncModeButtons();
    toast(`Objektfang (Jurten-Snap): ${fangOn ? 'an' : 'aus'}`);
    updateStatus();
  });
  $('#mode-ortho').addEventListener('click', () => {
    orthoOn = !orthoOn;
    syncModeButtons();
    toast(`Ortho: ${orthoOn ? 'an (nur achsenparallel)' : 'aus'}`);
  });
  $('#menubar').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-cmd]');
    if (!b) return;
    const menu = b.closest('details.menu');
    if (menu) menu.removeAttribute('open');
    const r = execCommand(b.dataset.cmd, commandActions());
    if (r) toast(r.message);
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
    li.textContent = 'Noch keine Konstruktionen gespeichert.';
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

async function loadExample(variant) {
  const file = variant === 'dreier' ? 'examples/dreier-jurte.json' : 'examples/beispiel-jurtenburg.json';
  const label = variant === 'dreier' ? 'Dreier-Jurte' : 'Beispiel-Jurtenburg';
  try {
    const res = await fetch(file);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    loadPlan(M.deserializePlan(await res.json()));
    fitView();
    toast(`${label} geladen`);
    return { ok: true, message: `${label} geladen` };
  } catch (err) {
    toast(`Beispiel konnte nicht geladen werden: ${err.message}`);
    return { ok: false, message: `Beispiel: ${err.message}` };
  }
}

function commandActions() {
  return {
    place: (type) => {
      placeType = type;
      syncPlaceCursor();
      return { ok: true, message: `Platzieren: ${SYMBOLS[type].label} – Klick auf die Fläche` };
    },
    neu: () => {
      loadPlan(M.createPlan());
      fitView();
      return { ok: true, message: 'Neue Jurten-Konstruktion erstellt' };
    },
    beispiel: (arg) => loadExample(arg),
    speichern: () => { saveJson(); return { ok: true, message: 'Als JSON gespeichert' }; },
    oeffnen: () => { $('#file-input').click(); return { ok: true, message: 'Datei-Dialog geöffnet' }; },
    pdf: () => { $('#btn-pdf').click(); return { ok: true, message: 'PDF-Export (DIN A4) gestartet' }; },
    drucken: () => { window.print(); return { ok: true, message: 'Druckdialog geöffnet' }; },
    zoomPct: (pct) => {
      view.zoom = M.clamp(pct / 100, 0.15, 6);
      renderAll();
      return { ok: true, message: `Zoom ${Math.round(view.zoom * 100)} %` };
    },
    zoomFit: () => { fitView(); return { ok: true, message: 'Ansicht angepasst' }; },
    ansicht: (v) => {
      viewMode = v;
      $('#view-mode').value = v;
      renderAll();
      return { ok: true, message: `Ansicht: ${v === 'plan' ? 'Grundriss' : v === 'side' ? 'Seitenansicht' : 'Explosionszeichnung'}` };
    },
    ebene: (key, on) => {
      plan.layers[key] = on;
      syncToolbar();
      renderAll();
      autosave();
      return { ok: true, message: `Ebene ${key}: ${on ? 'an' : 'aus'}` };
    },
    messen: () => { toggleMeasure(true); return { ok: true, message: 'Messmodus aktiv – zwei Punkte klicken' }; },
    info: () => {
      const el = selectionId ? M.getElement(plan, selectionId) : null;
      if (!el) return { ok: false, message: 'Kein Element ausgewählt' };
      const base = `${SYMBOLS[el.type]?.label || el.type}${el.label ? ` „${el.label}“` : ''} bei x ${fmt(el.x, 1)}, y ${fmt(el.y, 1)} · ${fmt(el.w, 1)} × ${fmt(el.h, 1)} m`;
      if (isJurteType(el.type)) {
        const spec = M.jurteSpec(el.type);
        return { ok: true, message: `${base} · ${jurteCorners(el.type)} Eckstangen · Seite ${fmt(jurteSideLength(el.type, el.w, el.h), 2)} m · Mittelstange ${fmt(M.jurteHeight(el.type, Math.min(el.w, el.h)), 2)} m (Δ ${fmt(spec.delta, 2)} m, DN ${spec.dachneigung}°)` };
      }
      return { ok: true, message: base };
    },
    stangenliste: () => {
      const lines = M.stueckliste(plan);
      return { ok: true, message: lines.length ? lines.join(' | ') : 'Keine Jurten vorhanden' };
    },
    stangenlisteCopy: async () => {
      const lines = M.stueckliste(plan);
      try {
        await navigator.clipboard.writeText(lines.join('\n'));
        return { ok: true, message: `Stückliste (${lines.length} Zeilen) in die Zwischenablage kopiert` };
      } catch {
        return { ok: false, message: 'Zwischenablage nicht verfügbar – siehe Sidebar' };
      }
    },
    loeschen: () => {
      if (!selectionId) return { ok: false, message: 'Kein Element ausgewählt' };
      mutate(() => { M.removeElement(plan, selectionId); selectionId = null; });
      return { ok: true, message: 'Element gelöscht' };
    },
    duplizieren: () => {
      if (!selectionId) return { ok: false, message: 'Kein Element ausgewählt' };
      mutate(() => { const c = M.duplicateElement(plan, selectionId); selectionId = c ? c.id : null; });
      return { ok: true, message: 'Element dupliziert' };
    },
    undo: () => { undo(); return { ok: true, message: 'Rückgängig' }; },
    redo: () => { redo(); return { ok: true, message: 'Wiederholen' }; },
    wiki: () => {
      window.open('https://wiki.jurtenland.eu/wiki/Hauptseite', '_blank', 'noopener');
      return { ok: true, message: 'Jurtenland-Wiki geöffnet' };
    },
  };
}

function wireCommandLine() {
  const cmd = $('#cmdline');
  const hist = [];
  let hi = -1;
  cmd.addEventListener('keydown', (e) => {
    e.stopPropagation();
    if (e.key === 'Enter') {
      const line = cmd.value.trim();
      if (line) {
        hist.push(line);
        hi = hist.length;
      }
      const r = execCommand(line, commandActions());
      if (r) toast(r.message);
      cmd.value = '';
      cmd.blur();
      svg.focus();
      e.preventDefault();
    } else if (e.key === 'ArrowUp') {
      if (hi > 0) { hi--; cmd.value = hist[hi] || ''; }
      e.preventDefault();
    } else if (e.key === 'ArrowDown') {
      if (hi < hist.length - 1) { hi++; cmd.value = hist[hi] || ''; }
      else { hi = hist.length; cmd.value = ''; }
      e.preventDefault();
    } else if (e.key === 'Escape') {
      cmd.value = '';
      cmd.blur();
      svg.focus();
    }
  });
}

function init() {
  window.addEventListener('error', (e) => toast(`JS-Fehler: ${e.message}`));
  window.addEventListener('unhandledrejection', (e) => toast(`Fehler: ${(e.reason && e.reason.message) || e.reason}`));
  buildPalette();
  bindToolbar();
  wireCommandLine();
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
  toast('Tipp: „Beispiel“ lädt eine fertige Jurtenburg – Jurten rasten an anderen Jurten ein');
}

init();
