import test from 'node:test';
import assert from 'node:assert/strict';
import { buildPlanPdf } from '../js/pdf.js';
import { createPlan, addElement, addPlane, jurteStats } from '../js/model.js';

const dec = new TextDecoder();

function samplePlan() {
  const p = createPlan({ width: 120, height: 80 });
  p.meta.title = 'Test-Konstruktion';
  p.meta.author = 'Stamm Test';
  const a = addElement(p, 'jurte', { x: 40, y: 40 });
  addElement(p, 'jurte', { x: 46, y: 40 });
  addPlane(p, 'seitenplane', a, 46, 40);
  return p;
}

test('buildPlanPdf erzeugt eine valide PDF-Datei (A4 quer)', () => {
  const bytes = buildPlanPdf(samplePlan(), {});
  const s = dec.decode(bytes);
  assert.ok(s.startsWith('%PDF-1.4'), 'Header fehlt');
  assert.ok(s.includes('/MediaBox [0 0 842 595]'), 'A4 quer MediaBox fehlt');
  assert.ok(s.includes('/Type /Catalog'), 'Catalog fehlt');
  assert.ok(s.includes('/BaseFont /Helvetica'), 'Font fehlt');
  assert.ok(s.includes('xref') && s.includes('trailer') && s.includes('%%EOF'), 'xref/trailer/EOF fehlen');
  assert.ok(s.includes('BT') && s.includes('Tf'), 'Text-Operatoren fehlen');
  assert.ok(s.includes('/Title ('), 'Info-Titel fehlt');
  const m = /\/Title \(([^)]*)\)/.exec(s);
  assert.ok(m && m[1].length > 0, 'Titel leer');
});

test('buildPlanPdf: Hochformat bei schmalem Plan, Maßstab 1:X im Titelblock', () => {
  const p = createPlan({ width: 60, height: 120 });
  addElement(p, 'kohte', { x: 30, y: 60 });
  const s = dec.decode(buildPlanPdf(p, {}));
  assert.ok(s.includes('/MediaBox [0 0 595 842]'), 'A4 hoch erwartet');
  assert.ok(/1:\d+/.test(s), 'Maßstab 1:X fehlt');
  assert.ok(s.includes('MASSSTAB'), 'Titelblock-Feld MASSSTAB fehlt (WinAnsi)');
});

test('buildPlanPdf: Jurten-Geometrie landet im Content-Stream (Viel points)', () => {
  const bytes = buildPlanPdf(samplePlan(), {});
  const s = dec.decode(bytes);
  const stream = s.split('stream\n')[1].split('\nendstream')[0];
  assert.ok((stream.match(/ l\n/g) || []).length > 20, 'zu wenig Linien (Jurten-Polygone fehlen)');
  assert.ok(stream.includes(' w\n'), 'Linienstärke fehlt');
  assert.ok(stream.includes(' rg\n') || stream.includes(' RG\n'), 'Farben fehlen');
});

test('buildPlanPdf: Bemaßung bei Auswahl im Stream', () => {
  const p = samplePlan();
  const sel = p.elements[0];
  const withDims = dec.decode(buildPlanPdf(p, { selectionId: sel.id, layers: { dims: true, connections: true, planes: true, labels: true } }));
  const without = dec.decode(buildPlanPdf(p, { selectionId: null, layers: { dims: false, connections: true, planes: true, labels: true } }));
  const count = (s) => (s.split('stream\n')[1].split('\nendstream')[0].match(/ Tj/g) || []).length;
  assert.ok(count(withDims) > count(without), 'Bemaßung fehlt');
});
