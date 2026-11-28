import { clamp, snap } from './model.js';
import { h } from './spec.js';

export const TILE_SIZE = 256;
export const TILE_URL = (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`;
export const ATTRIBUTION = 'Karte © OpenStreetMap-Mitwirkende';
export const MIN_ZOOM = 10;
export const MAX_ZOOM = 19;

export function lonToX(lon, z) {
  return ((lon + 180) / 360) * TILE_SIZE * Math.pow(2, z);
}

export function latToY(lat, z) {
  const rad = clamp(lat, -85, 85) * Math.PI / 180;
  const s = Math.sin(rad);
  return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * TILE_SIZE * Math.pow(2, z);
}

export function xToLon(x, z) {
  return (x / (TILE_SIZE * Math.pow(2, z))) * 360 - 180;
}

export function yToLat(y, z) {
  const n = Math.PI - (2 * Math.PI * y) / (TILE_SIZE * Math.pow(2, z));
  return (180 / Math.PI) * Math.atan(0.5 * (Math.exp(n) - Math.exp(-n)));
}

export function lonLatToTile(lon, lat, z) {
  return { x: lonToX(lon, z), y: latToY(lat, z) };
}

export function tileToLonLat(x, y, z) {
  return { lon: xToLon(x, z), lat: yToLat(y, z) };
}

export function metersPerPixel(lat, z) {
  return (156543.03392 * Math.cos((clamp(lat, -85, 85) * Math.PI) / 180)) / Math.pow(2, z);
}

export function mapTilesSpec(mapState, W, H) {
  const c = lonLatToTile(mapState.lon, mapState.lat, mapState.z);
  const gx0 = Math.floor((c.x - W / 2) / TILE_SIZE);
  const gx1 = Math.floor((c.x + W / 2) / TILE_SIZE);
  const gy0 = Math.floor((c.y - H / 2) / TILE_SIZE);
  const gy1 = Math.floor((c.y + H / 2) / TILE_SIZE);
  const nodes = [];
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gy = gy0; gy <= gy1; gy++) {
      nodes.push(h('image', {
        x: W / 2 + (gx * TILE_SIZE - c.x),
        y: H / 2 + (gy * TILE_SIZE - c.y),
        width: TILE_SIZE,
        height: TILE_SIZE,
        href: TILE_URL(mapState.z, gx, gy),
        preserveAspectRatio: 'none',
      }));
    }
  }
  return nodes;
}

export function screenToGlobal(mapState, W, H, sx, sy) {
  const c = lonLatToTile(mapState.lon, mapState.lat, mapState.z);
  return { x: c.x + (sx - W / 2), y: c.y + (sy - H / 2) };
}

export function globalToScreen(mapState, W, H, gx, gy) {
  const c = lonLatToTile(mapState.lon, mapState.lat, mapState.z);
  return { x: W / 2 + (gx - c.x), y: H / 2 + (gy - c.y) };
}

export function selectionToPlanRect(sel, z, gridSize = 5) {
  const x0 = lonToX(sel.wLon, z);
  const x1 = lonToX(sel.eLon, z);
  const y0 = latToY(sel.nLat, z);
  const y1 = latToY(sel.sLat, z);
  const center = tileToLonLat((x0 + x1) / 2, (y0 + y1) / 2, z);
  const mpp = metersPerPixel(center.lat, z);
  const g = gridSize > 0 ? gridSize : 1;
  const width = clamp(snap(Math.abs(x1 - x0) * mpp, g), 20, 4000);
  const height = clamp(snap(Math.abs(y1 - y0) * mpp, g), 20, 4000);
  return {
    width,
    height,
    map: { lat: center.lat, lon: center.lon, z, nLat: sel.nLat, sLat: sel.sLat, wLon: sel.wLon, eLon: sel.eLon },
  };
}

export function planMapLayerSpec(plan) {
  const m = plan.map;
  if (!m || !Number.isFinite(m.z)) return [];
  const z = m.z;
  const x0 = lonToX(m.wLon, z);
  const x1 = lonToX(m.eLon, z);
  const y0 = latToY(m.nLat, z);
  const y1 = latToY(m.sLat, z);
  const spanX = Math.max(x1 - x0, 1);
  const spanY = Math.max(y1 - y0, 1);
  const gx0 = Math.floor(x0 / TILE_SIZE);
  const gx1 = Math.floor(x1 / TILE_SIZE);
  const gy0 = Math.floor(y0 / TILE_SIZE);
  const gy1 = Math.floor(y1 / TILE_SIZE);
  const nodes = [];
  for (let gx = gx0; gx <= gx1; gx++) {
    for (let gy = gy0; gy <= gy1; gy++) {
      nodes.push(h('image', {
        x: ((gx * TILE_SIZE - x0) / spanX) * plan.width,
        y: ((gy * TILE_SIZE - y0) / spanY) * plan.height,
        width: (TILE_SIZE / spanX) * plan.width,
        height: (TILE_SIZE / spanY) * plan.height,
        href: TILE_URL(z, gx, gy),
        preserveAspectRatio: 'none',
      }));
    }
  }
  return nodes;
}

export function mapSelectionSpec(mapState, sel, W, H) {
  const z = mapState.z;
  const p0 = globalToScreen(mapState, W, H, lonToX(sel.wLon, z), latToY(sel.nLat, z));
  const p1 = globalToScreen(mapState, W, H, lonToX(sel.eLon, z), latToY(sel.sLat, z));
  const x = Math.min(p0.x, p1.x);
  const y = Math.min(p0.y, p1.y);
  const w = Math.abs(p1.x - p0.x);
  const hgt = Math.abs(p1.y - p0.y);
  const rect = selectionToPlanRect(sel, z, 1);
  const label = `${Math.round(rect.width)} m × ${Math.round(rect.height)} m`;
  return [
    h('rect', { x, y, width: w, height: hgt, fill: '#2563eb', 'fill-opacity': 0.15, stroke: '#2563eb', 'stroke-width': 2 }),
    h('text', { x: x + 6, y: y + 18, 'font-size': 14, 'font-family': 'sans-serif', fill: '#1e3a8a' }, [label]),
  ];
}

export function mapAttributionSpec(W, H) {
  return h('text', {
    x: W - 8, y: H - 8, 'text-anchor': 'end', 'font-size': 11, 'font-family': 'sans-serif', fill: '#333',
    'paint-order': 'stroke', stroke: '#fff', 'stroke-width': 3,
  }, [ATTRIBUTION]);
}
