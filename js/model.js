import { SYMBOLS } from './symbols.js';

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

function validMap(m) {
  if (!m || typeof m !== 'object') return null;
  const keys = ['lat', 'lon', 'z', 'nLat', 'sLat', 'wLon', 'eLon'];
  if (!keys.every((k) => Number.isFinite(m[k]))) return null;
  return {
    lat: m.lat,
    lon: m.lon,
    z: Math.round(m.z),
    nLat: m.nLat,
    sLat: m.sLat,
    wLon: m.wLon,
    eLon: m.eLon,
    server: typeof m.server === 'string' && m.server ? m.server : 'osm',
  };
}

export function createPlan(overrides = {}) {
  const base = {
    version: PLAN_VERSION,
    name: 'Neuer Lageplan',
    width: 200,
    height: 140,
    gridSize: 5,
    showGrid: true,
    meta: { title: 'Lageplan', event: '', date: '', author: '' },
    overlays: { legend: true, compass: true, scaleBar: true, title: true },
    map: null,
    elements: [],
  };
  const plan = { ...base, ...overrides };
  plan.meta = { ...base.meta, ...(overrides.meta || {}) };
  plan.overlays = { ...base.overlays, ...(overrides.overlays || {}) };
  plan.map = validMap(overrides.map);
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
  const i = plan.elements.findIndex((e) => e.id === id);
  if (i < 0) return false;
  plan.elements.splice(i, 1);
  return true;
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

export function rotateElement(plan, id, deg) {
  const el = getElement(plan, id);
  if (!el) return null;
  el.rotation = (((Math.round(deg / 15) * 15) % 360) + 360) % 360;
  return el;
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
    }));
  return createPlan({
    name: typeof data.name === 'string' ? data.name : 'Lageplan',
    width: num(data.width, 200),
    height: num(data.height, 140),
    gridSize: num(data.gridSize, 5),
    showGrid: data.showGrid !== false,
    meta: data.meta,
    overlays: data.overlays,
    map: data.map,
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
