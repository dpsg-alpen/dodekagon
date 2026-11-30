import test from 'node:test';
import assert from 'node:assert/strict';
import { printView, sideViewSpec, explodedSpec, dimsSpec } from '../js/render.js';
import { createPlan, addElement, addPlane, explodedParts, jurteHeight, roofSlopeLength, WALL_HEIGHT } from '../js/model.js';

test('printView: A4 quer bei breiten Plaenen, Plan seitenfuellend zentriert', () => {
  const plan = createPlan({ width: 200, height: 140 });
  const { W, H, view } = printView(plan, 14);
  assert.ok(W > H, '200x140 soll quer sein');
  const pw = plan.width * view.scale * view.zoom;
  const ph = plan.height * view.scale * view.zoom;
  assert.ok(Math.abs(view.tx - (W - pw) / 2) < 1e-9, 'tx zentriert');
  assert.ok(Math.abs(view.ty - (H - ph) / 2) < 1e-9, 'ty zentriert');
  assert.ok(pw <= W - 59 && ph <= H - 59, 'passt mit Rand auf die Seite');
  assert.ok(pw > W - 250 || ph > H - 250, 'fuellt die Seite weitgehend aus');
});

test('printView: A4 hoch bei schmalen Plaenen', () => {
  const plan = createPlan({ width: 100, height: 140 });
  const { W, H } = printView(plan, 14);
  assert.ok(W < H, '100x140 soll hoch sein');
});

test('jurteHeight/roofSlope: Masse plausibel', () => {
  assert.equal(jurteHeight('jurte', 6), 2.9);
  assert.equal(jurteHeight('superjurte', 8), 3.2);
  assert.equal(jurteHeight('gigajurte', 9), 3.5);
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  const slope = roofSlopeLength(j);
  assert.ok(slope > 3 && slope < 4, `Dachlatte ${slope.toFixed(2)} m`);
  assert.equal(WALL_HEIGHT, 1.65);
});

test('explodedParts: Mittelstange + n Eckstangen + n Dachlatten + Planen', () => {
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'superjurte', { x: 50, y: 50 });
  addPlane(p, 'doppelplane', j, 56, 50);
  const parts = explodedParts(p, j);
  assert.deepEqual(parts.map((x) => x.kind), ['Mittelstange', 'Eckstangen (Aufstellstäbe)', 'Dachlatten 44×24 mm', 'Jurtendach', 'Abdeckplane (Rauchloch)', 'Doppelplane']);
  assert.equal(parts[0].count, 2);
  assert.equal(parts[1].count, 16);
  assert.equal(parts[2].count, 16);
  assert.ok(parts[5].area > 0, 'Doppelplane-Flaeche fehlt');
});

test('sideViewSpec: enthaelt Dach, Mittelstange, Bemaßung', () => {
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  const s = sideViewSpec(j, []);
  const texts = s.nodes.filter((n) => n.tag === 'text').map((n) => n.children.join(''));
  assert.ok(texts.some((t) => t.includes('Seitenansicht')), 'Titel fehlt');
  assert.ok(texts.some((t) => t.includes('Ø 6,0 m')), 'Breitenmaß fehlt');
  assert.ok(texts.some((t) => t.includes('H 2,90 m')), 'Höhenmaß fehlt');
  assert.ok(s.nodes.some((n) => n.tag === 'line'), 'Stangen fehlen');
  const withPlane = sideViewSpec(j, [addPlane(p, 'seitenplane', j, 56, 50)]);
  assert.ok(withPlane.nodes.some((n) => n.tag === 'polygon'), 'Seitenplane fehlt in Seitenansicht');
});

test('explodedSpec: eine Zeile pro Teil mit Maßangabe', () => {
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  const s = explodedSpec(j, p);
  const texts = s.nodes.filter((n) => n.tag === 'text').map((n) => n.children.join(''));
  assert.ok(texts.some((t) => t.includes('Explosionszeichnung')));
  assert.ok(texts.some((t) => t.includes('2× Mittelstange – 2,90 m')));
  assert.ok(texts.some((t) => t.includes('12× Eckstangen (Aufstellstäbe) – 1,65 m')));
  assert.ok(texts.some((t) => t.includes('12× Dachlatten')));
});

test('Sonderansichten: px-Skalierung – vernuenftige Groesse, keine Riesen-Texte/Striche', () => {
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  for (const s of [sideViewSpec(j, []), explodedSpec(j, p)]) {
    assert.ok(s.W >= 300 && s.W <= 4000, `Spec-Breite ${s.W} px`);
    assert.ok(s.H >= 200 && s.H <= 4000, `Spec-Hoehe ${s.H} px`);
    const walk = (nodes) => {
      for (const n of nodes) {
        if (n.attrs && n.attrs['font-size'] !== undefined) {
          assert.ok(Number(n.attrs['font-size']) <= 20, `font-size ${n.attrs['font-size']} zu gross`);
        }
        if (n.attrs && n.attrs['stroke-width'] !== undefined) {
          assert.ok(Number(n.attrs['stroke-width']) <= 4, `stroke-width ${n.attrs['stroke-width']} zu dick`);
        }
        if (n.children) walk(n.children.filter((c) => typeof c !== 'string'));
      }
    };
    walk(s.nodes);
  }
});

test('dimsSpec: Ø und Seitenlänge als Bemaßung', () => {
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'gigajurte', { x: 50, y: 50 });
  const nodes = dimsSpec(j, 14);
  const texts = nodes.filter((n) => n.tag === 'text').map((n) => n.children.join(''));
  assert.ok(texts.some((t) => t.includes('Ø 9,0 m')));
  assert.ok(texts.some((t) => t.includes('Seite 1,56 m')));
});

test('createPlan: Ebenen-Defaults', () => {
  const p = createPlan();
  assert.deepEqual(p.layers, { planes: true, connections: true, dims: true, labels: true });
});
