import { SYMBOLS, isJurteType, jurteCorners, jurteArea, jurteSideLength } from './symbols.js';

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
    overlays: { legend: true, compass: true, scaleBar: true, title: true },
    layers: { planes: true, connections: true, dims: true, labels: true },
    elements: [],
  };
  const plan = { ...base, ...overrides };
  plan.meta = { ...base.meta, ...(overrides.meta || {}) };
  plan.overlays = { ...base.overlays, ...(overrides.overlays || {}) };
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
  return type === 'seitenplane' || type === 'doppelplane';
}

export function planeSides(type) {
  return type === 'doppelplane' ? 2 : 1;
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

export const WALL_HEIGHT = 1.8;

const JURTE_HEIGHT = { jurte: 2.8, superjurte: 3.2, gigajurte: 3.6 };
const JURTE_DIA = { jurte: 6, superjurte: 8, gigajurte: 9 };

export function jurteHeight(type, diameter) {
  const base = JURTE_DIA[type] || 6;
  return Math.round((((JURTE_HEIGHT[type] || 2.8) * diameter) / base) * 100) / 100;
}

export function roofSlopeLength(el) {
  const r = Math.min(el.w, el.h) / 2;
  const h = jurteHeight(el.type, Math.min(el.w, el.h));
  return Math.hypot(r, h - WALL_HEIGHT);
}

export function explodedParts(plan, el) {
  const n = jurteCorners(el.type);
  const d = Math.min(el.w, el.h);
  const parts = [
    { kind: 'Mittelstange', count: 1, length: jurteHeight(el.type, d) },
    { kind: 'Eckstangen', count: n, length: WALL_HEIGHT },
    { kind: 'Dachlatten', count: n, length: roofSlopeLength(el) },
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
  const step = isJurteType(el.type) ? 360 / jurteCorners(el.type) : 15;
  el.rotation = norm360(Math.round(deg / step) * step);
  return el;
}

export function jurteSnap(plan, el, x, y) {
  if (!el || !isJurteType(el.type)) return null;
  const nA = jurteCorners(el.type);
  const stepA = 360 / nA;
  const r = Math.min(el.w, el.h) / 2;
  const ap = r * Math.cos(Math.PI / nA);
  const threshold = Math.max(plan.gridSize, ap * 0.8);
  let best = null;
  for (const other of plan.elements) {
    if (other === el || !isJurteType(other.type)) continue;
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
        best = { d: dv, x: vx, y: vy, rotation: norm360(phiVert + 270) % stepA, kind: 'corner' };
      }
      if (nA === nB) {
        const phiEdge = other.rotation - 90 + (i + 0.5) * stepB;
        const radE = (phiEdge * Math.PI) / 180;
        const ex = other.x + Math.cos(radE) * (ap + apo);
        const ey = other.y + Math.sin(radE) * (ap + apo);
        const de = Math.hypot(ex - x, ey - y);
        if (de <= threshold && (!best || de < best.d)) {
          best = { d: de, x: ex, y: ey, rotation: norm360(other.rotation), kind: 'edge' };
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
    const n = jurteCorners(j.type);
    eckstangen += n;
    mittelstangen += 1;
    dachstangen += n;
    flaeche += jurteArea(j.type, j.w, j.h);
    const r = Math.min(j.w, j.h) / 2;
    minX = Math.min(minX, j.x - r);
    maxX = Math.max(maxX, j.x + r);
    minY = Math.min(minY, j.y - r);
    maxY = Math.max(maxY, j.y + r);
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
}
