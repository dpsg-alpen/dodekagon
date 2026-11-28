import test from 'node:test';
import assert from 'node:assert/strict';
import { printView } from '../js/render.js';
import { createPlan } from '../js/model.js';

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
