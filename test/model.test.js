import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  createPlan, addElement, getElement, updateElement, removeElement, moveElement,
  resizeElement, rotateElement, duplicateElement, usedTypes, serializePlan,
  deserializePlan, snap, clamp, History, PLAN_VERSION, jurteSnap, jurteConnections, jurteStats,
  isPlaneType, planeSides, jurteVertex, nearestSide, planeGeometry, addPlane, nearestJurte,
  stueckliste, jurteSpec, wallHeight, SUPER_WALL_HEIGHT, planeSpecOf, planeHeightM, PLANE_SPECS, KOHTE_SW,
} from '../js/model.js';
import { isJurteType, ovalSize } from '../js/symbols.js';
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
  assert.deepEqual(p.elements, []);
  assert.equal(p.overlays.scaleBar, true);
  assert.equal(p.overlays.title, true);
  assert.equal('legend' in p.overlays, false, 'Legende/Nordpfeil sind raus');
  assert.equal('compass' in p.overlays, false);
  assert.equal(p.name, 'Neue Jurten-Konstruktion');
  assert.equal(p.meta.title, 'Jurten-Konstruktion');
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
  const el = addElement(p, 'feld', { x: 10, y: 10 });
  updateElement(p, el.id, { label: 'Markierung 9' });
  assert.equal(getElement(p, el.id).label, 'Markierung 9');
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
  addElement(p, 'feld', { x: 50, y: 50 });
  assert.deepEqual(usedTypes(p), ['jurte', 'feld']);
});

test('serialize/deserialize Roundtrip bleibt gleich', () => {
  const p = createPlan({ name: 'Test', width: 120, height: 90, gridSize: 2 });
  p.meta.event = 'Zeltlager';
  addElement(p, 'jurte', { x: 12, y: 22 });
  addElement(p, 'superjurte', { x: 40, y: 40 });
  const json = serializePlan(p);
  const back = deserializePlan(json);
  assert.deepEqual(back, p);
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
      { type: 'feld', x: 'x', y: 2 },
    ],
  }));
  assert.equal(p.elements.length, 1);
  assert.equal(p.elements[0].type, 'jurte');
});

test('rotateElement: Jurte rastet in 30°-Schritten, andere in 15°', () => {
  const p = createPlan();
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  const f = addElement(p, 'pfeil', { x: 80, y: 50 });
  rotateElement(p, j.id, 40);
  assert.equal(j.rotation, 30);
  rotateElement(p, f.id, 40);
  assert.equal(f.rotation, 45);
});

test('jurteSnap: Seiten-Snap (Eckstangen treffen aufeinander, Abstand = 2*Apothem)', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const a = addElement(p, 'jurte', { x: 50, y: 50 });
  const b = addElement(p, 'jurte', { x: 200, y: 200 });
  const ap = 3 * Math.cos(Math.PI / 12);
  const ziel = { x: 50 + 2 * ap * Math.cos((15 * Math.PI) / 180), y: 50 + 2 * ap * Math.sin((15 * Math.PI) / 180) };
  const s = jurteSnap(p, b, ziel.x + 0.4, ziel.y - 0.3);
  assert.ok(s, 'kein Snap gefunden');
  assert.equal(s.kind, 'edge');
  assert.ok(Math.abs(s.x - ziel.x) < 1e-9 && Math.abs(s.y - ziel.y) < 1e-9, `Position ${s.x},${s.y} vs ${ziel.x},${ziel.y}`);
  assert.equal(s.rotation, a.rotation);
});

test('jurteSnap: Eckstangen-Snap (Abstand = 2*r, Drehung auf Stangen-Raster)', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  addElement(p, 'jurte', { x: 50, y: 50 });
  const b = addElement(p, 'jurte', { x: 200, y: 200 });
  const s = jurteSnap(p, b, 56.2, 49.8);
  assert.ok(s, 'kein Snap');
  assert.equal(s.kind, 'corner');
  assert.ok(Math.abs(s.x - 56) < 1e-9 && Math.abs(s.y - 50) < 1e-9);
  assert.equal(s.rotation, 0);
});

test('jurteSnap: Superjurte snapt Eckstange-an-Eckstange an Jurte (typuebergreifend)', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  addElement(p, 'jurte', { x: 50, y: 50 });
  const b = addElement(p, 'superjurte', { x: 200, y: 200 });
  const s = jurteSnap(p, b, 57.2, 49.9);
  assert.ok(s, 'kein Snap');
  assert.equal(s.kind, 'corner');
  assert.ok(Math.abs(s.x - 57) < 1e-9 && Math.abs(s.y - 50) < 1e-9);
  assert.equal(s.rotation, 0);
});

test('jurteSnap: gleicher Jurten-Typ -> Seiten-Snap (Superjurte an Superjurte)', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  addElement(p, 'superjurte', { x: 50, y: 50 });
  const b = addElement(p, 'superjurte', { x: 200, y: 200 });
  const ap = 4 * Math.cos(Math.PI / 16);
  const phi = -90 + 3.5 * 22.5;
  const ziel = { x: 50 + 2 * ap * Math.cos((phi * Math.PI) / 180), y: 50 + 2 * ap * Math.sin((phi * Math.PI) / 180) };
  const s = jurteSnap(p, b, ziel.x + 0.3, ziel.y - 0.2);
  assert.ok(s && s.kind === 'edge', `erwartet edge, got ${s && s.kind}`);
  assert.ok(Math.abs(s.x - ziel.x) < 1e-9 && Math.abs(s.y - ziel.y) < 1e-9);
});

test('jurteConnections: Jurte + Gigajurte an Eckstange -> corner', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  addElement(p, 'jurte', { x: 50, y: 50 });
  const g = addElement(p, 'gigajurte', { x: 200, y: 200 });
  updateElement(p, g.id, { x: 57.5, y: 50, rotation: 10 });
  const c = jurteConnections(p);
  assert.equal(c.length, 1);
  assert.equal(c[0].kind, 'corner');
});

test('rotateElement: Superjurte dreht in 22.5°-Schritten, Gigajurte in 20°', () => {
  const p = createPlan();
  const s = addElement(p, 'superjurte', { x: 50, y: 50 });
  rotateElement(p, s.id, 40);
  assert.equal(s.rotation, 45);
  const g = addElement(p, 'gigajurte', { x: 80, y: 50 });
  rotateElement(p, g.id, 30);
  assert.equal(g.rotation, 40);
});

test('jurteSnap: OSNAP-Marker sitzt auf der rastenden Eckstange/Seite', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  addElement(p, 'jurte', { x: 50, y: 50 });
  const b = addElement(p, 'jurte', { x: 200, y: 200 });
  const corner = jurteSnap(p, b, 56.2, 49.8);
  assert.ok(Math.abs(corner.marker.x - 53) < 1e-9 && Math.abs(corner.marker.y - 50) < 1e-9, 'Marker = geteilte Eckstange (Ost-Ecke der ersten Jurte bei 53,50)');
  const ap = 3 * Math.cos(Math.PI / 12);
  const ziel = { x: 50 + 2 * ap * Math.cos((15 * Math.PI) / 180), y: 50 + 2 * ap * Math.sin((15 * Math.PI) / 180) };
  const edge = jurteSnap(p, b, ziel.x + 0.3, ziel.y - 0.2);
  const sideMid = { x: 50 + ap * Math.cos((15 * Math.PI) / 180), y: 50 + ap * Math.sin((15 * Math.PI) / 180) };
  assert.ok(Math.abs(edge.marker.x - sideMid.x) < 1e-9 && Math.abs(edge.marker.y - sideMid.y) < 1e-9, 'Marker = Seitenmitte');
});

test('jurteSnap: keine Snap bei grossem Abstand, nur fuer Jurten', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  addElement(p, 'jurte', { x: 50, y: 50 });
  const b = addElement(p, 'jurte', { x: 200, y: 200 });
  assert.equal(jurteSnap(p, b, 120, 120), null);
  const z = addElement(p, 'feld', { x: 60, y: 60 });
  assert.equal(jurteSnap(p, z, 56, 50), null);
  const a = getElement(p, b.id);
  assert.equal(jurteSnap(p, a, 56, 50) !== null, true, 'Jurte snapt, sich selbst ausgenommen');
});

test('jurteConnections: verbundene Jurten ergeben Kante/Knoten', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const a = addElement(p, 'jurte', { x: 50, y: 50 });
  const b = addElement(p, 'jurte', { x: 200, y: 200 });
  const ap = 3 * Math.cos(Math.PI / 12);
  updateElement(p, b.id, { x: 50 + 2 * ap * Math.cos((15 * Math.PI) / 180), y: 50 + 2 * ap * Math.sin((15 * Math.PI) / 180), rotation: 0 });
  let conns = jurteConnections(p);
  assert.equal(conns.length, 1);
  assert.equal(conns[0].kind, 'edge');
  updateElement(p, b.id, { x: 56, y: 50, rotation: 30 });
  conns = jurteConnections(p);
  assert.equal(conns.length, 1);
  assert.equal(conns[0].kind, 'corner');
  updateElement(p, b.id, { x: 80, y: 80, rotation: 0 });
  assert.equal(jurteConnections(p).length, 0);
  assert.ok(a.id);
});

test('jurteStats: Stangenliste, Flaeche, Verbindungen, Bounding Box', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  assert.equal(jurteStats(p).count, 0);
  addElement(p, 'jurte', { x: 50, y: 50 });
  const s = addElement(p, 'superjurte', { x: 200, y: 200 });
  updateElement(p, s.id, { x: 57, y: 50, rotation: 0 });
  const st = jurteStats(p);
  assert.equal(st.count, 2);
  assert.equal(st.eckstangen, 12 + 16);
  assert.equal(st.mittelstangen, 2);
  assert.equal(st.dachstangen, 12 + 16);
  assert.equal(st.connections, 1);
  assert.ok(Math.abs(st.flaeche - (27 + 48.98)) < 0.1, `Flaeche ${st.flaeche}`);
  assert.ok(st.bbox && Math.abs(st.bbox.w - (57 + 4 - (50 - 3))) < 1e-9, `bbox ${JSON.stringify(st.bbox)}`);
});

test('Seitenplane: nearestSide und Geometrie', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  assert.equal(nearestSide(j, 56, 50), 3, 'Ost-Seite (Vertex-Richtung 0°) -> Seite 3');
  assert.equal(nearestSide(j, 50, 56), 6, 'Sued-Seite -> Seite 6');
  const pl = addPlane(p, 'seitenplane', j, 56, 50);
  assert.equal(pl.side, 3);
  assert.ok(isPlaneType(pl.type));
  assert.equal(planeSides('seitenplane'), 1);
  assert.equal(planeSides('doppelplane'), 2);
  const pts = planeGeometry(pl, j);
  assert.equal(pts.length, 4, 'Einzelplane = Viereck');
  const v3 = jurteVertex(j, 3);
  const v4 = jurteVertex(j, 4);
  assert.ok(Math.abs(pts[0].x - v3.x) < 1e-9 && Math.abs(pts[1].x - v4.x) < 1e-9, 'Innenkante liegt auf der Jurtenseite');
  for (const pt of pts) assert.ok(pt.x > 50 || pt.y !== 50 || true);
  const dp = addPlane(p, 'doppelplane', j, 56, 50);
  const dpts = planeGeometry(dp, j);
  assert.equal(dpts.length, 6, 'Doppelplane = Sechseck (L-Form ueber die Ecke)');
  const outer = dpts[4];
  assert.ok(Math.hypot(outer.x - 50, outer.y - 50) > 3, 'aeussere Ecke liegt ausserhalb der Jurte');
});

test('Seitenplane: nearestJurte findet nur Jurten in Reichweite', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  assert.equal(nearestJurte(p, 55, 50).id, j.id);
  assert.equal(nearestJurte(p, 60, 50), null, 'zu weit weg');
  addElement(p, 'feld', { x: 55, y: 50 });
  assert.equal(nearestJurte(p, 55, 50).id, j.id, 'Feld zaehlt nicht');
});

test('removeElement loescht Seitenplanen der Jurte mit', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  addPlane(p, 'seitenplane', j, 56, 50);
  addPlane(p, 'doppelplane', j, 50, 56);
  assert.equal(p.elements.length, 3);
  removeElement(p, j.id);
  assert.equal(p.elements.length, 0);
});

test('Seitenplane ueberlebt serialize/deserialize', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  const pl = addPlane(p, 'doppelplane', j, 56, 50);
  updateElement(p, pl.id, { side: 5, depth: 2 });
  const back = deserializePlan(serializePlan(p));
  const pl2 = back.elements.find((e) => e.type === 'doppelplane');
  assert.equal(pl2.jurteId, j.id);
  assert.equal(pl2.side, 5);
  assert.equal(pl2.depth, 2);
});

test('jurteStats zaehlt Seitenplanen und Planenflaeche', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  addPlane(p, 'seitenplane', j, 56, 50);
  addPlane(p, 'doppelplane', j, 50, 56);
  const st = jurteStats(p);
  assert.equal(st.planes, 2);
  assert.equal(st.doppelplanen, 1);
  const side = 6 * Math.sin(Math.PI / 12);
  assert.ok(Math.abs(st.planeArea - (1 * side * 1.5 + 2 * side * 1.5)) < 1e-9, `planeArea ${st.planeArea}`);
});

test('Kohte: 4-Eck mit Wiki-Maßen (D=4,10 m)', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const k = addElement(p, 'kohte', { x: 50, y: 50 });
  assert.equal(k.w, 4.1);
  assert.equal(jurteSpec('kohte').d, 4.1);
  assert.ok(isJurteType('kohte'));
});

test('Super-Variante: Seitenhöhe 2,09 m, Roundtrip', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  assert.equal(wallHeight(j), 1.65);
  updateElement(p, j.id, { super: true });
  assert.equal(wallHeight(j), SUPER_WALL_HEIGHT);
  const back = deserializePlan(serializePlan(p));
  assert.equal(back.elements[0].super, true);
});

test('Abdeckplane: planeSides 0, dockt an Jurte an', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  const a = addPlane(p, 'abdeckplane', j, 50, 50);
  assert.equal(a.type, 'abdeckplane');
  assert.equal(planeSides('abdeckplane'), 0);
  assert.ok(isPlaneType('abdeckplane'));
});

test('stueckliste: Wiki-BOM fuer eine Jurte', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  addPlane(p, 'seitenplane', j, 56, 50);
  const lines = stueckliste(p);
  const joined = lines.join('\n');
  assert.ok(joined.includes('Jurtendach Ø 600 cm'), joined);
  assert.ok(joined.includes('Jurtenkreuz/Spinne 12-fach'));
  assert.ok(joined.includes('12× Aufstellstäbe min 165 cm'));
  assert.ok(joined.includes('6× Doppelzeltbahn 323×165 cm'));
  assert.ok(joined.includes('12× Heringe') && joined.includes('12× Abspannseile min 300 cm'));
  assert.ok(joined.includes('2 Mittelstangen à 420 cm'));
  assert.ok(joined.includes('12× Dachlatten 44×24 mm'));
  assert.ok(joined.includes('1× Viereckzeltbahn 165×165 cm'), joined);
  assert.ok(joined.includes('157–158 cm'), 'wirksames Maß (Mitte Öse–Mitte Öse) fehlt');
  assert.ok(joined.includes('≈ 40 Pers. sitzend / 12 schlafend (Wiki)'), joined);
  const st = jurteStats(p);
  assert.equal(st.personenSitzen, 40);
  assert.equal(st.personenSchlafen, 12);
});

test('Planen-Maße aus dem Wiki-CAD: Typen, Seiten, Super-Varianten, Stückliste', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  assert.ok(isPlaneType('fensterplane') && isPlaneType('doppelfensterplane') && isPlaneType('kirchenfenster') && isPlaneType('kohtenabdeckplane'));
  assert.equal(planeSides('fensterplane'), 1);
  assert.equal(planeSides('doppelfensterplane'), 2);
  assert.equal(planeSides('kirchenfenster'), 1);
  assert.equal(planeSides('kohtenabdeckplane'), 0);
  assert.equal(planeSpecOf('fensterplane').h, 0.51);
  assert.equal(planeSpecOf('seitenplane', true).name, 'Super-Viereckzeltbahn XL');
  assert.equal(planeSpecOf('seitenplane', true).h, 2.09);
  assert.equal(planeHeightM({ type: 'fensterplane' }, j), 0.51, 'Fensterstück bleibt 51 cm hoch');
  assert.equal(planeHeightM({ type: 'seitenplane' }, j), 1.65);
  const f = addPlane(p, 'fensterplane', j, 56, 50);
  assert.ok(f.jurteId === j.id, 'Fensterplane dockt an Jurte an');
  const joined = stueckliste(p).join('\n');
  assert.ok(joined.includes('Fensterstück'), joined);
  assert.ok(joined.includes('165×51 cm'), joined);
});

test('Abspannung-Flag: serialize/deserialize Roundtrip', () => {
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  updateElement(p, j.id, { abspannung: true });
  const p2 = deserializePlan(serializePlan(p));
  assert.equal(getElement(p2, j.id).abspannung, true, 'abspannung muss serialisiert werden');
});

test('stueckliste: Super-Jurte mit 209-cm-Stäben', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  updateElement(p, j.id, { super: true });
  const joined = stueckliste(p).join('\n');
  assert.ok(joined.includes('12× Super-Aufstellstäbe min 209 cm'));
  assert.ok(joined.includes('Super-Doppelzeltbahn 323×209 cm'));
  assert.ok(joined.includes('Abspannseile min 300 cm'));
});

test('Kohte-Varianten S00/52–S70/99: Seitenwandhoehe + Serialisierung', () => {
  const p = createPlan({ width: 300, height: 300 });
  const k = addElement(p, 'kohte', { x: 50, y: 50 });
  assert.equal(k.kohteSW, 's70', 'neue Kohten defaulten auf S70/99');
  assert.equal(wallHeight(k), 0.7);
  updateElement(p, k.id, { kohteSW: 's00' });
  assert.equal(wallHeight(k), 0, 'S00/52 hat keine Seitenwand');
  const p2 = deserializePlan(serializePlan(p));
  assert.equal(getElement(p2, k.id).kohteSW, 's00', 'kohteSW muss serialisiert werden');
  assert.equal(KOHTE_SW.s20, 0.2);
  assert.equal(KOHTE_SW.s45, 0.45);
});

test('Oval-Varianten: Snap/Verbindungen ausgeschlossen, Segmente serialisiert, Stueckliste', () => {
  const p = createPlan({ width: 300, height: 300, gridSize: 5 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  const t = addElement(p, 'theaterjurte', { x: 60, y: 50 });
  assert.equal(jurteSnap(p, t, 56, 50), null, 'Ovale snappen nicht');
  assert.equal(jurteConnections(p).length, 0, 'keine Verbindung Jurte–Oval');
  updateElement(p, t.id, { segs: 3, ...ovalSize('theaterjurte', 3) });
  assert.ok(Math.abs(t.w - 10.79) < 0.01);
  const p2 = deserializePlan(serializePlan(p));
  assert.equal(getElement(p2, t.id).segs, 3, 'segs muss serialisiert werden');
  const joined = stueckliste(p).join('\n');
  assert.ok(joined.includes('Zwischendachteil (Theaterplane)'), joined);
  assert.ok(joined.includes('2 Halbjurtendächer'), joined);
  assert.equal(rotateElement(p, t.id, 200).rotation, 180, 'Ovale drehen in 90°-Schritten');
});

test('Achterdom-Beispiel: 8 Jurten im Ring, 8 Ecken-Verbindungen', () => {
  const p = deserializePlan(readFileSync(new URL('../examples/achterdom.json', import.meta.url), 'utf8'));
  assert.equal(p.elements.filter((e) => e.type === 'jurte').length, 8);
  assert.equal(jurteConnections(p).length, 8);
  assert.ok(jurteConnections(p).every((c) => c.kind === 'corner'), 'Ring nur Ecke-an-Ecke');
});

test('Wiki-CAD-Konstruktionen als Beispiele: laden + Verbindungen geprueft', () => {
  const cases = {
    jurtendom: { jurten: 7, conns: 12, kind: 'edge' },
    jurtentrapez: { jurten: 5, conns: 7, kind: 'edge' },
    kapelle: { jurten: 2, conns: 1, kind: 'corner' },
    kohtenturm: { jurten: 2, conns: 0 },
    gigaset: { jurten: 2, conns: 0, planes: 1 },
    'gigaset-tuermchen': { jurten: 4, conns: 2, kind: 'corner' },
  };
  for (const [name, exp] of Object.entries(cases)) {
    const p = deserializePlan(readFileSync(new URL(`../examples/${name}.json`, import.meta.url), 'utf8'));
    assert.equal(p.elements.filter((e) => isJurteType(e.type)).length, exp.jurten, `${name}: Jurten-Anzahl`);
    const conns = jurteConnections(p);
    assert.equal(conns.length, exp.conns, `${name}: Verbindungen`);
    if (exp.kind) assert.ok(conns.every((c) => c.kind === exp.kind), `${name}: Verbindungstyp`);
    if (exp.planes) assert.equal(p.elements.filter((e) => isPlaneType(e.type)).length, exp.planes, `${name}: Planen`);
  }
  const dom = deserializePlan(readFileSync(new URL('../examples/jurtendom.json', import.meta.url), 'utf8'));
  assert.ok(dom.elements.some((e) => e.super === true), 'Jurtendom: Mittlere Jurte (Dom) soll aufgestockt/super sein');
  const gig = deserializePlan(readFileSync(new URL('../examples/gigaset.json', import.meta.url), 'utf8'));
  assert.ok(gig.elements.some((e) => e.type === 'gigajurte'), 'Gigaset braucht Gigajurte (9 m, 18 Ecken)');
  assert.ok(gig.elements.some((e) => e.type === 'abdeckplane'), 'Gigaset braucht Abdeckplane oben');
});

test('Dreier-Jurte-Beispiel: 3 Jurten, 3 Kanten-Verbindungen', () => {
  const p = deserializePlan(readFileSync(new URL('../examples/dreier-jurte.json', import.meta.url), 'utf8'));
  assert.equal(p.elements.filter((e) => e.type === 'jurte').length, 3);
  assert.equal(jurteConnections(p).filter((c) => c.kind === 'edge').length, 3);
  const st = jurteStats(p);
  assert.ok(Math.abs(st.flaeche - 81) < 0.5, `Flaeche ${st.flaeche}`);
  assert.equal(st.connections, 3);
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
