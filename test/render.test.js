import test from 'node:test';
import assert from 'node:assert/strict';
import { printView, sideViewSpec, sideViewMultiSpec, explodedSpec, dimsSpec } from '../js/render.js';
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

test('sideViewSpec: Rauchloch dunkel + Abdeckplane-Kappe; Wand/Oesen nur mit Seitenplanen', () => {
  const p = createPlan({ width: 300, height: 300 });
  const j = addElement(p, 'jurte', { x: 50, y: 50 });
  // ohne Seitenplanen: keine Wand, keine Oesen, nur freie Eckstangen + Hinweis
  const noWall = sideViewSpec(j, []);
  const circles0 = noWall.nodes.filter((n) => n.tag === 'circle');
  assert.equal(circles0.length, 1, 'ohne Planen nur das Rauchloch, keine Oesen');
  assert.equal(circles0[0].attrs.fill, '#0f1013', 'Rauchloch muss dunkel gefuellt sein');
  assert.ok(Number(circles0[0].attrs.r) > 0, 'Rauchloch-Radius fehlt');
  const texts0 = noWall.nodes.filter((n) => n.tag === 'text').map((n) => n.children.join(''));
  assert.ok(texts0.some((t) => t.includes('keine Seitenplanen')), 'Hinweis „Wand offen“ fehlt');
  assert.ok(noWall.nodes.some((n) => n.tag === 'line' && n.attrs.stroke === '#9aa0aa'), 'freie Eckstangen fehlen');
  // mit Seitenplane: Wand + 12 Oesen am Saum
  const withWall = sideViewSpec(j, [addPlane(p, 'seitenplane', j, 56, 50)]);
  const circles1 = withWall.nodes.filter((n) => n.tag === 'circle');
  assert.equal(circles1.length, 13, 'mit Plane: 1 Rauchloch + 12 Oesen erwartet');
  const caps = withWall.nodes.filter((n) => n.tag === 'polygon' && n.attrs.fill === '#6b7280');
  assert.equal(caps.length, 1, 'Abdeckplane-Kappe ueber dem Rauchloch fehlt');
  const texts1 = withWall.nodes.filter((n) => n.tag === 'text').map((n) => n.children.join(''));
  assert.ok(texts1.some((t) => t.includes('Abdeckplane')), 'Abdeckplane-Beschriftung fehlt');
  assert.ok(texts1.some((t) => t.includes('Rauchloch')), 'Rauchloch-Beschriftung fehlt');
  assert.ok(!texts1.some((t) => t.includes('keine Seitenplanen')), 'Wand-offen-Hinweis darf mit Planen nicht erscheinen');
});

test('sideViewMultiSpec: alle Jurten nebeneinander, klickbar, mit Titeln und Ø-Bemaßung', () => {
  const p = createPlan({ width: 400, height: 300 });
  const j1 = addElement(p, 'jurte', { x: 50, y: 50 });
  const j2 = addElement(p, 'superjurte', { x: 90, y: 60 });
  const s = sideViewMultiSpec([j1, j2], p);
  const groups = s.nodes.filter((n) => n.tag === 'g' && n.attrs['data-jurte-id']);
  assert.equal(groups.length, 2, 'jede Jurte braucht eine klickbare Gruppe');
  assert.deepEqual(groups.map((g) => g.attrs['data-jurte-id']).sort(), [j1.id, j2.id].sort());
  const texts = s.nodes.filter((n) => n.tag === 'text').map((n) => n.children.join(''));
  assert.ok(texts.some((t) => t.includes('Seitenansicht – 2 Jurten')), 'Uebersichts-Titel fehlt');
  assert.ok(texts.some((t) => t.includes('Jurte (6 m)')) && texts.some((t) => t.includes('Superjurte (8 m)')), 'Jurten-Beschriftungen fehlen');
  assert.ok(texts.filter((t) => t.startsWith('Ø ')).length === 2, 'Ø-Bemaßung pro Jurte fehlt');
  assert.ok(s.W > 600, `Breite ${s.W} px soll beide Jurten fassen`);
  assert.ok(texts.filter((t) => t.includes('ohne Planen')).length === 2, 'ohne Planen muessen beide Jurten als „ohne Planen“ markiert sein');
  // mit Seitenplane an j1: Markierung nur noch bei j2
  addPlane(p, 'seitenplane', j1, 60, 50);
  const s2 = sideViewMultiSpec([j1, j2], p);
  const texts2 = s2.nodes.filter((n) => n.tag === 'text').map((n) => n.children.join(''));
  assert.equal(texts2.filter((t) => t.includes('ohne Planen')).length, 1, 'nur die Jurte ohne Plane darf markiert sein');
  assert.ok(texts2.some((t) => t === 'Jurte (6 m)'), 'Jurte mit Plane ohne Markierung expected');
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
