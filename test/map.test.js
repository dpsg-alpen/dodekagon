import test from 'node:test';
import assert from 'node:assert/strict';
import {
  lonToX, latToY, xToLon, yToLat, lonLatToTile, tileToLonLat,
  metersPerPixel, selectionToPlanRect, planMapLayerSpec, mapTilesSpec, TILE_URL,
} from '../js/map.js';
import { createPlan } from '../js/model.js';

test('Web-Mercator: Ursprung bei Zoom 0', () => {
  assert.equal(lonToX(0, 0), 128);
  assert.ok(Math.abs(latToY(0, 0) - 128) < 1e-9);
});

test('lon/lat <-> Kachel-Koordinaten Roundtrip', () => {
  const lon = 10.5;
  const lat = 47.55;
  const z = 14;
  assert.ok(Math.abs(xToLon(lonToX(lon, z), z) - lon) < 1e-9);
  assert.ok(Math.abs(yToLat(latToY(lat, z), z) - lat) < 1e-9);
  const t = lonLatToTile(lon, lat, z);
  const back = tileToLonLat(t.x, t.y, z);
  assert.ok(Math.abs(back.lon - lon) < 1e-9);
  assert.ok(Math.abs(back.lat - lat) < 1e-9);
});

test('metersPerPixel: Äquator Zoom 0 = ca. 156543 m/px', () => {
  assert.ok(Math.abs(metersPerPixel(0, 0) - 156543.03392) < 1e-6);
  assert.ok(Math.abs(metersPerPixel(60, 0) - 156543.03392 / 2) < 1e-3);
  assert.ok(Math.abs(metersPerPixel(0, 1) - 156543.03392 / 2) < 1e-6);
});

test('TILE_URL baut OSM-Kachel-URL', () => {
  assert.equal(TILE_URL(13, 1234, 5678), 'https://tile.openstreetmap.org/13/1234/5678.png');
});

test('selectionToPlanRect rechnet Fläche in Meter um und snappt', () => {
  const z = 16;
  const cx = lonToX(0, z);
  const cy = latToY(0, z);
  const c0 = tileToLonLat(cx - 128, cy - 128, z);
  const c1 = tileToLonLat(cx + 128, cy + 128, z);
  const sel = { nLat: c0.lat, sLat: c1.lat, wLon: c0.lon, eLon: c1.lon };
  const rect = selectionToPlanRect(sel, z, 5);
  const erwartet = Math.round((256 * metersPerPixel(0, z)) / 5) * 5;
  assert.ok(Math.abs(erwartet - 610) < 20, `Plausibilität: ${erwartet} m`);
  assert.equal(rect.width, erwartet);
  assert.equal(rect.height, erwartet);
  assert.equal(rect.map.z, z);
  assert.ok(Math.abs(rect.map.lat) < 1e-6);
  assert.ok(Math.abs(rect.map.lon) < 1e-6);
});

test('planMapLayerSpec erzeugt ein Bild pro betroffener Kachel', () => {
  const z = 10;
  const x0 = 2560;
  const y0 = 2560;
  const map = {
    lat: 0, lon: 0, z,
    nLat: yToLat(y0, z), sLat: yToLat(y0 + 256, z),
    wLon: xToLon(x0, z), eLon: xToLon(x0 + 256, z),
  };
  const plan = createPlan({ width: 100, height: 50, map });
  const nodes = planMapLayerSpec(plan);
  assert.ok(nodes.length >= 4 && nodes.length <= 9, `Kachelanzahl ${nodes.length}`);
  for (const n of nodes) {
    assert.equal(n.tag, 'image');
    assert.match(n.attrs.href, new RegExp(`^https://tile\\.openstreetmap\\.org/${z}/\\d+/\\d+\\.png$`));
    assert.ok(n.attrs.width > 0 && n.attrs.height > 0);
  }
});

test('planMapLayerSpec ohne Karte ist leer', () => {
  assert.deepEqual(planMapLayerSpec(createPlan()), []);
});

test('mapTilesSpec liefert Kacheln für den sichtbaren Bereich', () => {
  const nodes = mapTilesSpec({ lat: 47.55, lon: 10.5, z: 13 }, 800, 600);
  assert.ok(nodes.length >= 9);
  assert.ok(nodes.length <= 64);
  for (const n of nodes) assert.equal(n.tag, 'image');
});
