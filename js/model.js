import { SYMBOLS, isJurteType, isOvalType, jurteCorners, cornerCount, ovalSize, jurteArea, jurteSideLength } from './symbols.js';

export const PLAN_VERSION = 1;
export const MIN_SIZE = 1;

export function uid() {
  if (globalThis.crypto && typeof globalThis.crypto.randomUUID === 'function') return globalThis.crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

export function clamp(v, lo, hi) {
  return Math.min(hi, Math.max(lo, v));
}

export function snap(v, grid) {
  const g = grid > 0 ? grid : 1;
  return Math.round(v / g) * g;
}

export function createPlan(overrides = {}) {
  const base = {
    version: PLAN_VERSION,
    name: 'Neue Jurten-Konstruktion',
    width: 120,
    height: 80,
    gridSize: 5,
    showGrid: true,
    meta: { title: 'Jurten-Konstruktion', event: '', date: '', author: '' },
    overlays: { scaleBar: true, title: true },
    layers: { planes: true, connections: true, dims: true, labels: true },
    elements: [],
  };
  const plan = { ...base, ...overrides };
  plan.meta = { ...base.meta, ...(overrides.meta || {}) };
  plan.overlays = {
    scaleBar: !overrides.overlays || overrides.overlays.scaleBar !== false,
    title: !overrides.overlays || overrides.overlays.title !== false,
  };
  plan.layers = { ...base.layers, ...(overrides.layers || {}) };
  plan.elements = Array.isArray(overrides.elements) ? overrides.elements : [];
  return plan;
}

export function addElement(plan, type, pos) {
  const sym = SYMBOLS[type];
  if (!sym) throw new Error(`Unbekannter Symboltyp: ${type}`);
  const el = {
    id: uid(),
    type,
    x: snap(pos.x, plan.gridSize),
    y: snap(pos.y, plan.gridSize),
    w: sym.defaultSize.w,
    h: sym.defaultSize.h,
    rotation: 0,
    label: sym.defaultLabel || '',
    color: sym.color,
    ...(sym.kohteSW ? { kohteSW: sym.kohteSW } : {}),
    ...(sym.oval ? { segs: 1 } : {}),
  };
  plan.elements.push(el);
  return el;
}

export function getElement(plan, id) {
  return plan.elements.find((e) => e.id === id) || null;
}

export function updateElement(plan, id, patch) {
  const el = getElement(plan, id);
  if (!el) return null;
  Object.assign(el, patch);
  return el;
}

export function removeElement(plan, id) {
  const el = getElement(plan, id);
  const i = plan.elements.findIndex((e) => e.id === id);
  if (i < 0) return false;
  plan.elements.splice(i, 1);
  if (el && isJurteType(el.type)) {
    plan.elements = plan.elements.filter((e) => e.jurteId !== id);
  }
  return true;
}

export function isPlaneType(type) {
  return ['seitenplane', 'doppelplane', 'abdeckplane', 'fensterplane', 'doppelfensterplane', 'kirchenfenster', 'kohtenabdeckplane'].includes(type);
}

export function planeSides(type) {
  if (type === 'doppelplane' || type === 'doppelfensterplane') return 2;
  if (type === 'abdeckplane' || type === 'kohtenabdeckplane') return 0;
  return 1;
}

// Planen-Masse nach Jurtenland-Wiki "CAD" (wiki.jurtenland.eu/wiki/CAD):
// Kantenmass der Planen vs. wirksames Mass Mitte Oese-Mitte Oese (157-158 cm bei 165 cm Kante).
export const PLANE_SPECS = {
  seitenplane: { name: 'Viereckzeltbahn', w: 1.65, h: 1.65, note: 'wirksam 157\u2013158 cm (Mitte \u00d6se\u2013Mitte \u00d6se)' },
  doppelplane: { name: 'Doppelzeltbahn', w: 3.23, h: 1.65 },
  fensterplane: { name: 'Fensterst\u00fcck (Folie/T\u00fcll)', w: 1.65, h: 0.51 },
  doppelfensterplane: { name: 'Doppelfensterst\u00fcck', w: 3.23, h: 0.51 },
  kirchenfenster: { name: 'Kirchenfenster', w: 1.65, h: 1.65 },
  abdeckplane: { name: 'Jurtenabdeckplane', w: 1.2, h: 1.2 },
  kohtenabdeckplane: { name: 'Kohtenabdeckplane', w: 0.9, h: 0.9 },
};

export function planeSpecOf(type, isSuper = false) {
  const base = PLANE_SPECS[type] || { name: type, w: 0, h: 0 };
  if (isSuper && (type === 'seitenplane' || type === 'doppelplane' || type === 'kirchenfenster')) {
    return { name: `Super-${base.name} XL`, w: base.w, h: 2.09 };
  }
  return base;
}

// Wandhoehe, die eine Plane in der Seitenansicht abdeckt (Super-Jurte: 2,09 m).
export function planeHeightM(plane, jurte) {
  if (!plane) return jurte ? wallHeight(jurte) : WALL_HEIGHT;
  return planeSpecOf(plane.type, !!(jurte && jurte.super === true)).h;
}

export function jurteVertex(jurte, i) {
  const n = jurteCorners(jurte.type);
  const step = 360 / n;
  const r = Math.min(jurte.w, jurte.h) / 2;
  const a = ((jurte.rotation - 90 + i * step) * Math.PI) / 180;
  return { x: jurte.x + Math.cos(a) * r, y: jurte.y + Math.sin(a) * r };
}

export function nearestSide(jurte, x, y) {
  const n = jurteCorners(jurte.type);
  const step = 360 / n;
  const ang = (Math.atan2(y - jurte.y, x - jurte.x) * 180) / Math.PI;
  const rel = ang - (jurte.rotation - 90);
  const i = Math.round(rel / step - 0.5);
  return ((i % n) + n) % n;
}

export function planeGeometry(plane, jurte) {
  const n = jurteCorners(jurte.type);
  const step = 360 / n;
  const depth = Number.isFinite(plane.depth) && plane.depth > 0 ? plane.depth : 1.5;
  const sides = planeSides(plane.type);
  const i0 = ((Math.round(plane.side) % n) + n) % n;
  const v = (i) => jurteVertex(jurte, i);
  const sideNormal = (i) => {
    const a = ((jurte.rotation - 90 + (i + 0.5) * step) * Math.PI) / 180;
    return { x: Math.cos(a), y: Math.sin(a) };
  };
  const vi = [];
  for (let k = 0; k <= sides; k++) vi.push(v(i0 + k));
  if (sides === 1) {
    const nrm = sideNormal(i0);
    return [
      vi[0],
      vi[1],
      { x: vi[1].x + nrm.x * depth, y: vi[1].y + nrm.y * depth },
      { x: vi[0].x + nrm.x * depth, y: vi[0].y + nrm.y * depth },
    ];
  }
  const n0 = sideNormal(i0);
  const n1 = sideNormal(i0 + 1);
  const bisA = ((jurte.rotation - 90 + (i0 + 1) * step) * Math.PI) / 180;
  const bis = { x: Math.cos(bisA), y: Math.sin(bisA) };
  const cornerOuter = { x: vi[1].x + bis.x * (depth / Math.cos(Math.PI / n)), y: vi[1].y + bis.y * (depth / Math.cos(Math.PI / n)) };
  return [
    vi[0],
    vi[1],
    vi[2],
    { x: vi[2].x + n1.x * depth, y: vi[2].y + n1.y * depth },
    cornerOuter,
    { x: vi[0].x + n0.x * depth, y: vi[0].y + n0.y * depth },
  ];
}

export function addPlane(plan, type, jurte, px, py) {
  if (!isPlaneType(type)) throw new Error(`Kein Seitenplane-Typ: ${type}`);
  if (!jurte || !isJurteType(jurte.type)) throw new Error('Seitenplane braucht eine Jurte');
  const side = nearestSide(jurte, px, py);
  const el = {
    id: uid(),
    type,
    jurteId: jurte.id,
    side,
    depth: 1.5,
    x: jurte.x,
    y: jurte.y,
    w: Math.min(jurte.w, jurte.h),
    h: 2,
    rotation: jurte.rotation || 0,
    label: type === 'doppelplane' ? 'Doppelplane' : 'Seitenplane',
    color: type === 'doppelplane' ? '#7a6a53' : '#9e8b6e',
  };
  plan.elements.push(el);
  return el;
}

export function nearestJurte(plan, x, y, maxExtra = 4) {
  let best = null;
  for (const el of plan.elements) {
    if (!isJurteType(el.type)) continue;
    const r = Math.min(el.w, el.h) / 2;
    const d = Math.hypot(el.x - x, el.y - y) - r;
    if (d <= maxExtra && (!best || d < best.d)) best = { jurte: el, d };
  }
  return best ? best.jurte : null;
}

export const WALL_HEIGHT = 1.65;
export const SUPER_WALL_HEIGHT = 2.09;

// Maße nach Jurtenland-Wiki („Wichtige Maße“ + „Stückliste Jurte“, wiki.jurtenland.eu)
export const JURTE_SPECS = {
  kohte: { d: 4.1, wall: 1.65, delta: 1.0, dachneigung: 40, rauchloch: 0.6, mittel: 2.7, stange: 420 },
  jurte: { d: 6, wall: 1.65, delta: 0.97, dachneigung: 21, rauchloch: 1.2, mittel: 2.9, stange: 420 },
  superjurte: { d: 8, wall: 1.65, delta: 1.52, dachneigung: 24, rauchloch: 1.27, mittel: 3.2, stange: 510 },
  gigajurte: { d: 9, wall: 1.65, delta: 1.85, dachneigung: 25, rauchloch: 1.27, mittel: 3.5, stange: 510 },
  // Ovale Varianten (Wiki "Die Theaterjurte"/CAD): Grunddurchmesser wie Jurte/Kohte, pro Segment +157 cm
  theaterjurte: { d: 6.08, wall: 1.65, delta: 0.97, dachneigung: 21, rauchloch: 1.2, mittel: 2.9, stange: 420 },
  langkohte: { d: 4.1, wall: 1.65, delta: 1.0, dachneigung: 40, rauchloch: 0.6, mittel: 2.7, stange: 420 },
};

// Kohten-Varianten nach Wiki-CAD (Seitenwandhoehe in m; S20/53 = Erdstreifen ca. 20 cm)
export const KOHTE_SW = { s00: 0, s20: 0.2, s45: 0.45, s70: 0.7 };

export function wallHeight(el) {
  if (el.type === 'kohte' && KOHTE_SW[el.kohteSW] !== undefined) return KOHTE_SW[el.kohteSW];
  const spec = jurteSpec(el.type);
  const wall = el.super ? SUPER_WALL_HEIGHT : spec.wall;
  return Math.round(((wall * Math.min(el.w, el.h)) / spec.d) * 100) / 100;
}

export function jurteSpec(type) {
  return JURTE_SPECS[type] || JURTE_SPECS.jurte;
}

export function jurteHeight(type, diameter) {
  const spec = jurteSpec(type);
  return Math.round((spec.mittel * diameter * 100) / spec.d) / 100;
}

export function roofSlopeLength(el) {
  const d = Math.min(el.w, el.h);
  const spec = jurteSpec(el.type);
  return Math.hypot(d / 2, (spec.delta * d) / spec.d);
}

export function stueckliste(plan) {
  const lines = [];
  const byType = {};
  for (const el of plan.elements) {
    if (isJurteType(el.type)) (byType[el.type] = byType[el.type] || []).push(el);
  }
  let planes = 0;
  let abdeck = 0;
  let planeArea = 0;
  for (const el of plan.elements) {
    if (!isPlaneType(el.type)) continue;
    planes++;
    if (el.type === 'abdeckplane' || el.type === 'kohtenabdeckplane') abdeck++;
    const j = el.jurteId ? getElement(plan, el.jurteId) : null;
    if (j && isJurteType(j.type) && el.type !== 'abdeckplane') {
      planeArea += planeSides(el.type) * jurteSideLength(j.type, j.w, j.h) * (el.depth || 1.5);
    }
  }
  for (const [type, els] of Object.entries(byType)) {
    const n = cornerCount(els[0]);
    const spec = jurteSpec(type);
    const count = els.length;
    const superCount = els.filter((e) => e.super).length;
    const normalCount = count - superCount;
    const label = `${count}× ${SYMBOLS[type].label}`;
    if (isOvalType(type)) {
      const segSum = els.reduce((a, e) => a + (e.segs || 1), 0);
      lines.push(`${label}: 2 Halbjurtendächer Ø ${Math.round(spec.d * 100)} cm · ${segSum}× Zwischendachteil (Theaterplane) à 157 cm · Oval-Abdeckplane · 2 Mittelstangen à ${spec.stange} cm · Jurtenkreuz/Spinne ${n}-fach`);
    } else {
      lines.push(`${label}: 1 Jurtendach Ø ${Math.round(spec.d * 100)} cm · Jurtenkreuz/Spinne ${n}-fach · Abdeckplane mit Rundleine · 2 Mittelstangen à ${spec.stange} cm · 1 Blockseilrolle · 2 Kunsthanfseile (300 + ${spec.stange === 420 ? 600 : 900} cm)`);
    }
    if (normalCount) lines.push(`  ${normalCount * n}× Aufstellstäbe min 165 cm · ${(normalCount * n) / 2}× Doppelzeltbahn 323×165 cm (oder ${normalCount * 2 * n} Viereckbahnen)`);
    if (superCount) lines.push(`  ${superCount * n}× Super-Aufstellstäbe min 209 cm · ${(superCount * n) / 2}× Super-Doppelzeltbahn 323×209 cm (oder ${superCount * 2 * n} Super-Viereckplanen)`);
    lines.push(`  ${count * n}× Heringe · ${count * n}× Abspannseile min ${spec.stange === 420 ? 300 : 450} cm · ${count * n}× Erdnägel`);
    lines.push(`  ${count * n}× Dachlatten 44×24 mm à ${fmt2(roofSlopeLength(els[0]))} m (Gerüst)`);
  }
  if (planes) {
    const byPlane = {};
    for (const el of plan.elements) {
      if (!isPlaneType(el.type)) continue;
      (byPlane[el.type] = byPlane[el.type] || []).push(el);
    }
    for (const [type, els] of Object.entries(byPlane)) {
      const supers = els.filter((e) => {
        const j = e.jurteId ? getElement(plan, e.jurteId) : null;
        return j && j.super === true;
      }).length;
      const specN = planeSpecOf(type, false);
      const specS = planeSpecOf(type, true);
      const dim = (s) => `${Math.round(s.w * 100)}\u00d7${Math.round(s.h * 100)} cm`;
      if (supers && supers !== els.length) lines.push(`${els.length - supers}\u00d7 ${specN.name} ${dim(specN)}${specN.note ? ` (${specN.note})` : ''}`);
      if (supers) lines.push(`${supers}\u00d7 ${specS.name} ${dim(specS)}`);
      if (!supers) lines.push(`${els.length}\u00d7 ${specN.name} ${dim(specN)}${specN.note ? ` (${specN.note})` : ''}`);
    }
    lines.push(`${fmt2(planeArea)} m\u00b2 Planenfl\u00e4che gesamt${abdeck ? ` \u00b7 ${abdeck}\u00d7 Abdeckplane (Rauchloch)` : ''}`);
  }
  const st = jurteStats(plan);
  if (st.count) lines.push(`Gesamt: ${st.count} Zelte · Grundfläche ${fmt2(st.flaeche)} m² · Kapazität ≈ ${st.personenSitzen} Pers. sitzend / ${st.personenSchlafen} schlafend (Wiki) · ${st.connections} Verbindungen`);
  return lines;
}

function fmt2(n) {
  return Number(n).toFixed(2).replace('.', ',');
}

export function explodedParts(plan, el) {
  const n = cornerCount(el);
  const d = Math.min(el.w, el.h);
  const segs = el.segs || 1;
  const parts = [
    { kind: 'Mittelstange', count: 2, length: jurteHeight(el.type, d) },
    { kind: 'Eckstangen (Aufstellstäbe)', count: n, length: wallHeight(el) },
    { kind: 'Dachlatten 44×24 mm', count: n, length: roofSlopeLength(el) },
    ...(isOvalType(el.type)
      ? [
          { kind: 'Halbjurtendach', count: 2, length: d / 2 },
          { kind: 'Zwischendachteil (Theaterplane) à 157 cm', count: segs, length: 1.57 },
        ]
      : [{ kind: 'Jurtendach', count: 1, length: d }]),
    { kind: 'Abdeckplane (Rauchloch)', count: 1, area: Math.PI * Math.pow((jurteSpec(el.type).rauchloch * d) / jurteSpec(el.type).d / 2, 2), length: (jurteSpec(el.type).rauchloch * d) / jurteSpec(el.type).d, width: 0 },
  ];
  for (const p of plan.elements) {
    if (!isPlaneType(p.type) || p.jurteId !== el.id) continue;
    const side = jurteSideLength(el.type, el.w, el.h);
    const depth = Number.isFinite(p.depth) && p.depth > 0 ? p.depth : 1.5;
    parts.push({
      kind: p.type === 'doppelplane' ? 'Doppelplane' : 'Seitenplane',
      count: 1,
      length: planeSides(p.type) * side,
      width: depth,
      area: planeSides(p.type) * side * depth,
    });
  }
  return parts;
}

export function moveElement(plan, id, x, y) {
  const el = getElement(plan, id);
  if (!el) return null;
  const g = plan.gridSize;
  const loX = Math.min(el.w / 2, plan.width / 2);
  const hiX = Math.max(el.w / 2, plan.width - el.w / 2);
  const loY = Math.min(el.h / 2, plan.height / 2);
  const hiY = Math.max(el.h / 2, plan.height - el.h / 2);
  el.x = clamp(snap(x, g), loX, hiX);
  el.y = clamp(snap(y, g), loY, hiY);
  return el;
}

export function resizeElement(plan, id, w, h) {
  const el = getElement(plan, id);
  if (!el) return null;
  const g = plan.gridSize;
  el.w = Math.max(MIN_SIZE, snap(w, g));
  el.h = Math.max(MIN_SIZE, snap(h, g));
  return el;
}

function norm360(a) {
  return ((a % 360) + 360) % 360;
}

export function rotateElement(plan, id, deg) {
  const el = getElement(plan, id);
  if (!el) return null;
  const step = isOvalType(el.type) ? 90 : isJurteType(el.type) ? 360 / jurteCorners(el.type) : 15;
  el.rotation = norm360(Math.round(deg / step) * step);
  return el;
}

export function jurteSnap(plan, el, x, y) {
  if (!el || !isJurteType(el.type) || isOvalType(el.type)) return null; // Ovale snappen nicht an Ecken/Kanten
  const nA = jurteCorners(el.type);
  const stepA = 360 / nA;
  const r = Math.min(el.w, el.h) / 2;
  const ap = r * Math.cos(Math.PI / nA);
  const threshold = Math.max(plan.gridSize, ap * 0.8);
  let best = null;
  for (const other of plan.elements) {
    if (other === el || !isJurteType(other.type) || isOvalType(other.type)) continue;
    const nB = jurteCorners(other.type);
    const stepB = 360 / nB;
    const ro = Math.min(other.w, other.h) / 2;
    const apo = ro * Math.cos(Math.PI / nB);
    for (let i = 0; i < nB; i++) {
      const phiVert = other.rotation - 90 + i * stepB;
      const radV = (phiVert * Math.PI) / 180;
      const vx = other.x + Math.cos(radV) * (r + ro);
      const vy = other.y + Math.sin(radV) * (r + ro);
      const dv = Math.hypot(vx - x, vy - y);
      if (dv <= threshold && (!best || dv < best.d)) {
        best = {
          d: dv, x: vx, y: vy, rotation: norm360(phiVert + 270) % stepA, kind: 'corner',
          marker: { x: other.x + Math.cos(radV) * ro, y: other.y + Math.sin(radV) * ro },
        };
      }
      if (nA === nB) {
        const phiEdge = other.rotation - 90 + (i + 0.5) * stepB;
        const radE = (phiEdge * Math.PI) / 180;
        const ex = other.x + Math.cos(radE) * (ap + apo);
        const ey = other.y + Math.sin(radE) * (ap + apo);
        const de = Math.hypot(ex - x, ey - y);
        if (de <= threshold && (!best || de < best.d)) {
          best = {
            d: de, x: ex, y: ey, rotation: norm360(other.rotation), kind: 'edge',
            marker: { x: other.x + Math.cos(radE) * apo, y: other.y + Math.sin(radE) * apo },
          };
        }
      }
    }
  }
  if (best) {
    const loX = Math.min(el.w / 2, plan.width / 2);
    const hiX = Math.max(el.w / 2, plan.width - el.w / 2);
    const loY = Math.min(el.h / 2, plan.height / 2);
    const hiY = Math.max(el.h / 2, plan.height - el.h / 2);
    best.x = clamp(best.x, loX, hiX);
    best.y = clamp(best.y, loY, hiY);
  }
  return best;
}

export function jurteStats(plan) {
  const js = plan.elements.filter((e) => isJurteType(e.type));
  const planes = plan.elements.filter((e) => isPlaneType(e.type));
  let planeArea = 0;
  let doppelplanen = 0;
  for (const p of planes) {
    if (p.type === 'doppelplane') doppelplanen++;
    const j = p.jurteId ? getElement(plan, p.jurteId) : null;
    if (j && isJurteType(j.type)) {
      planeArea += planeSides(p.type) * jurteSideLength(j.type, j.w, j.h) * (Number.isFinite(p.depth) && p.depth > 0 ? p.depth : 1.5);
    }
  }
  let eckstangen = 0;
  let mittelstangen = 0;
  let dachstangen = 0;
  let flaeche = 0;
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;
  for (const j of js) {
    const n = cornerCount(j);
    eckstangen += n;
    mittelstangen += isOvalType(j.type) ? 2 : 1;
    dachstangen += n;
    flaeche += jurteArea(j.type, j.w, j.h);
    const r = Math.min(j.w, j.h) / 2;
    minX = Math.min(minX, j.x - r);
    maxX = Math.max(maxX, j.x + r);
    minY = Math.min(minY, j.y - r);
    maxY = Math.max(maxY, j.y + r);
  }
  let personenSchlafen = 0;
  let personenSitzen = 0;
  for (const j of js) {
    const area = jurteArea(j.type, j.w, j.h);
    const factor = area / 27;
    personenSchlafen += Math.round(12 * factor);
    personenSitzen += Math.round(40 * factor);
  }
  return {
    count: js.length,
    eckstangen,
    mittelstangen,
    dachstangen,
    flaeche,
    connections: jurteConnections(plan).length,
    planes: planes.length,
    doppelplanen,
    planeArea,
    personenSchlafen,
    personenSitzen,
    bbox: js.length ? { x: minX, y: minY, w: maxX - minX, h: maxY - minY } : null,
  };
}

export function jurteConnections(plan) {
  const out = [];
  const js = plan.elements.filter((e) => isJurteType(e.type));
  for (let i = 0; i < js.length; i++) {
    for (let j = i + 1; j < js.length; j++) {
      const a = js[i];
      const b = js[j];
      if (isOvalType(a.type) || isOvalType(b.type)) continue; // Ovale haben keine regelm. Kanten
      const na = jurteCorners(a.type);
      const nb = jurteCorners(b.type);
      const ra = Math.min(a.w, a.h) / 2;
      const rb = Math.min(b.w, b.h) / 2;
      const d = Math.hypot(a.x - b.x, a.y - b.y);
      if (Math.abs(d - (ra + rb)) < 0.1) {
        out.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, kind: 'corner' });
        continue;
      }
      if (na === nb) {
        const step = 360 / na;
        const apSum = (ra + rb) * Math.cos(Math.PI / na);
        if (norm360(a.rotation - b.rotation) % step === 0 && Math.abs(d - apSum) < 0.1) {
          out.push({ x1: a.x, y1: a.y, x2: b.x, y2: b.y, kind: 'edge' });
        }
      }
    }
  }
  return out;
}

export function duplicateElement(plan, id) {
  const el = getElement(plan, id);
  if (!el) return null;
  const copy = { ...el, id: uid() };
  plan.elements.push(copy);
  return moveElement(plan, copy.id, el.x + plan.gridSize, el.y + plan.gridSize);
}

export function usedTypes(plan) {
  return [...new Set(plan.elements.map((e) => e.type))];
}

export function serializePlan(plan) {
  return JSON.stringify({ ...plan, version: PLAN_VERSION }, null, 2);
}

function num(v, d) {
  return Number.isFinite(v) && v > 0 ? v : d;
}

export function deserializePlan(json) {
  const data = typeof json === 'string' ? JSON.parse(json) : json;
  if (!data || typeof data !== 'object') throw new Error('Ungültige Datei');
  if (data.version !== PLAN_VERSION) throw new Error(`Unbekannte Plan-Version: ${data.version}`);
  const elements = (Array.isArray(data.elements) ? data.elements : [])
    .filter((e) => e && SYMBOLS[e.type] && Number.isFinite(e.x) && Number.isFinite(e.y))
    .map((e) => ({
      id: typeof e.id === 'string' && e.id ? e.id : uid(),
      type: e.type,
      x: Number(e.x),
      y: Number(e.y),
      w: Number.isFinite(e.w) && e.w > 0 ? Number(e.w) : SYMBOLS[e.type].defaultSize.w,
      h: Number.isFinite(e.h) && e.h > 0 ? Number(e.h) : SYMBOLS[e.type].defaultSize.h,
      rotation: Number.isFinite(e.rotation) ? (((Number(e.rotation) % 360) + 360) % 360) : 0,
      label: typeof e.label === 'string' ? e.label : (SYMBOLS[e.type].defaultLabel || ''),
      color: typeof e.color === 'string' ? e.color : SYMBOLS[e.type].color,
      ...(isPlaneType(e.type)
        ? {
            jurteId: typeof e.jurteId === 'string' ? e.jurteId : null,
            side: Number.isFinite(e.side) ? Math.round(e.side) : 0,
            depth: Number.isFinite(e.depth) && e.depth > 0 ? Number(e.depth) : 1.5,
          }
        : {}),
      ...(isJurteType(e.type) ? {
        ...(e.super === true ? { super: true } : {}),
        ...(e.abspannung === true ? { abspannung: true } : {}),
        ...(isOvalType(e.type) ? { segs: Math.max(1, Math.min(3, Math.round(Number(e.segs) || 1))) } : {}),
        ...(e.type === 'kohte' && KOHTE_SW[e.kohteSW] !== undefined ? { kohteSW: e.kohteSW } : {}),
      } : {}),
    }));
  return createPlan({
    name: typeof data.name === 'string' ? data.name : 'Jurten-Konstruktion',
    width: num(data.width, 200),
    height: num(data.height, 140),
    gridSize: num(data.gridSize, 5),
    showGrid: data.showGrid !== false,
    meta: data.meta,
    overlays: data.overlays,
    layers: data.layers,
    elements,
  });
}

export class History {
  constructor(limit = 100) {
    this.limit = limit;
    this.past = [];
    this.future = [];
  }

  push(state) {
    this.past.push(state);
    if (this.past.length > this.limit) this.past.shift();
    this.future.length = 0;
  }

  undo(current) {
    if (!this.past.length) return null;
    this.future.push(current);
    return this.past.pop();
  }

  redo(current) {
    if (!this.future.length) return null;
    this.past.push(current);
    return this.future.pop();
  }

  clear() {
    this.past.length = 0;
    this.future.length = 0;
  }

  canUndo() {
    return this.past.length > 0;
  }

  canRedo() {
    return this.future.length > 0;
  }
}
