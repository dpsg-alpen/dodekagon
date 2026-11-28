import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createPlan, addElement, getElement, updateElement, removeElement, moveElement,
  resizeElement, rotateElement, duplicateElement, usedTypes, serializePlan,
  deserializePlan, snap, clamp, History, PLAN_VERSION,
} from '../js/model.js';
import { SYMBOLS } from '../js/symbols.js';

test('snap rundet auf das Raster', () => {
  assert.equal(snap(7.4, 5), 5);
  assert.equal(snap(7.6, 5), 10);
  assert.equal(snap(3, 0), 3);
});

test('clamp begrenzt Werte', () => {
  assert.equal(clamp(5, 0, 10), 5);
  assert.equal(clamp(-1, 0, 10), 0);
  assert.equal(clamp(11, 0, 10), 10);
});

test('createPlan liefert gültige Defaults', () => {
  const p = createPlan();
  assert.equal(p.version, PLAN_VERSION);
  assert.equal(p.map, null);
  assert.deepEqual(p.elements, []);
  assert.equal(p.overlays.legend, true);
});

test('addElement snappt Position und setzt Defaults', () => {
  const p = createPlan({ gridSize: 5 });
  const el = addElement(p, 'jurte', { x: 12.4, y: 8 });
  assert.equal(el.x, 10);
  assert.equal(el.y, 10);
  assert.equal(el.w, SYMBOLS.jurte.defaultSize.w);
  assert.equal(el.rotation, 0);
  assert.equal(el.color, SYMBOLS.jurte.color);
  assert.ok(el.id);
  assert.equal(p.elements.length, 1);
});

test('addElement wirft bei unbekanntem Typ', () => {
  assert.throws(() => addElement(createPlan(), 'unbekannt', { x: 0, y: 0 }), /Unbekannter Symboltyp/);
});

test('moveElement bleibt innerhalb der Planfläche', () => {
  const p = createPlan({ width: 100, height: 80, gridSize: 5 });
  const el = addElement(p, 'jurte', { x: 50, y: 40 });
  moveElement(p, el.id, -500, 9999);
  assert.equal(el.x, 3);
  assert.equal(el.y, 77);
  moveElement(p, el.id, 50, 40);
  assert.equal(el.x, 50);
  assert.equal(el.y, 40);
});

test('resizeElement snappt und erzwingt Mindestgröße', () => {
  const p = createPlan({ gridSize: 5 });
  const el = addElement(p, 'feld', { x: 50, y: 50 });
  resizeElement(p, el.id, 13, 0.2);
  assert.equal(el.w, 15);
  assert.equal(el.h, 1);
});

test('rotateElement snappt auf 15° und normalisiert', () => {
  const p = createPlan();
  const el = addElement(p, 'pfeil', { x: 50, y: 50 });
  rotateElement(p, el.id, 370);
  assert.equal(el.rotation, 15);
  rotateElement(p, el.id, -20);
  assert.equal(el.rotation, 345);
});

test('updateElement und removeElement', () => {
  const p = createPlan();
  const el = addElement(p, 'zelt', { x: 10, y: 10 });
  updateElement(p, el.id, { label: 'Zelt 9' });
  assert.equal(getElement(p, el.id).label, 'Zelt 9');
  assert.equal(removeElement(p, el.id), true);
  assert.equal(removeElement(p, el.id), false);
  assert.equal(p.elements.length, 0);
});

test('duplicateElement erzeugt Kopie mit neuer ID und Versatz', () => {
  const p = createPlan({ gridSize: 5 });
  const el = addElement(p, 'jurte', { x: 10, y: 10 });
  const copy = duplicateElement(p, el.id);
  assert.notEqual(copy.id, el.id);
  assert.equal(copy.type, 'jurte');
  assert.equal(copy.x, 15);
  assert.equal(copy.y, 15);
  assert.equal(p.elements.length, 2);
});

test('usedTypes listet eindeutige Typen', () => {
  const p = createPlan();
  addElement(p, 'jurte', { x: 10, y: 10 });
  addElement(p, 'jurte', { x: 30, y: 10 });
  addElement(p, 'see', { x: 50, y: 50 });
  assert.deepEqual(usedTypes(p), ['jurte', 'see']);
});

test('serialize/deserialize Roundtrip bleibt gleich', () => {
  const p = createPlan({ name: 'Test', width: 120, height: 90, gridSize: 2 });
  p.meta.event = 'Zeltlager';
  p.map = { lat: 47.5, lon: 10.5, z: 14, nLat: 47.6, sLat: 47.4, wLon: 10.4, eLon: 10.6, server: 'osm' };
  addElement(p, 'jurte', { x: 12, y: 22 });
  addElement(p, 'lagerfeuer', { x: 40, y: 40 });
  const json = serializePlan(p);
  const back = deserializePlan(json);
  assert.deepEqual(back, p);
  assert.equal(back.map.z, 14);
  assert.equal(back.map.server, 'osm');
});

test('deserializePlan lehnt falsche Version ab', () => {
  assert.throws(() => deserializePlan(JSON.stringify({ version: 999, elements: [] })), /Version/);
});

test('deserializePlan filtert ungültige Elemente', () => {
  const p = deserializePlan(JSON.stringify({
    version: PLAN_VERSION,
    elements: [
      { id: 'a', type: 'jurte', x: 5, y: 5 },
      { type: 'kaputt', x: 1, y: 1 },
      { type: 'see', x: 'x', y: 2 },
    ],
  }));
  assert.equal(p.elements.length, 1);
  assert.equal(p.elements[0].type, 'jurte');
});

test('History: undo/redo', () => {
  const h = new History();
  h.push('s1');
  h.push('s2');
  assert.equal(h.undo('s3'), 's2');
  assert.equal(h.undo('s2'), 's1');
  assert.equal(h.undo('s1'), null);
  assert.equal(h.redo('s1'), 's2');
  assert.equal(h.redo('s2'), 's3');
  assert.equal(h.redo('s3'), null);
  h.push('s9');
  assert.equal(h.redo('s9'), null);
});
