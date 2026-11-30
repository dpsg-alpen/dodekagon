import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');

function bootApp() {
  const dom = new JSDOM(html, { url: 'https://dpsg-alpen.github.io/dodekagon/', pretendToBeVisual: true });
  const { window } = dom;
  const keys = ['document', 'window', 'localStorage', 'Image', 'XMLSerializer', 'MouseEvent', 'KeyboardEvent', 'Event', 'CustomEvent', 'HTMLElement', 'SVGElement', 'Element', 'Node', 'navigator', 'getComputedStyle'];
  for (const k of keys) {
    if (window[k] !== undefined && globalThis[k] === undefined) globalThis[k] = window[k];
  }
  globalThis.document = window.document;
  globalThis.window = window;
  globalThis.localStorage = window.localStorage;
  globalThis.Image = window.Image;
  globalThis.XMLSerializer = window.XMLSerializer;
  const svg = window.document.querySelector('#canvas');
  svg.setPointerCapture = () => {};
  svg.releasePointerCapture = () => {};
  return { dom, window, document: window.document, svg };
}

function elementPositions(svg) {
  return [...svg.querySelectorAll('#world g.element')].map((g) => {
    const m = /translate\(([-\d.]+) ([-\d.]+)\)/.exec(g.getAttribute('transform'));
    return { x: Number(m[1]), y: Number(m[2]) };
  });
}

test('Smoke: Jurten-Tool bootet, Jurten snappen zu Jurtenburg, Stangenliste, Druck', async () => {
  const { window, document, svg } = bootApp();
  await import('../js/app.js');

  const jurteButtons = [...document.querySelectorAll('.sym')].filter((b) => b.title.startsWith('Jurte'));
  assert.equal(jurteButtons.length, 1, 'genau eine Jurte (6 m) in der Palette');
  assert.ok([...document.querySelectorAll('.sym')].some((b) => b.title.startsWith('Superjurte')), 'Superjurte fehlt');
  assert.ok([...document.querySelectorAll('.sym')].some((b) => b.title.startsWith('Gigajurte')), 'Gigajurte fehlt');
  assert.ok(svg.querySelector('#world'), 'Plan-Ansicht fehlt nach Init');

  const down = (x, y) => svg.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
  const up = (x, y) => svg.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: x, clientY: y }));

  jurteButtons[0].click();
  down(400, 300);
  up(400, 300);
  down(423, 300);
  up(423, 300);
  const pos = elementPositions(svg);
  assert.equal(pos.length, 2, 'zwei Jurten platziert');
  const d = Math.hypot(pos[0].x - pos[1].x, pos[0].y - pos[1].y);
  assert.ok(Math.abs(d - 6) < 0.01, `Jurten sollen Eckstange-an-Eckstange snappen (Abstand 6 m), ist ${d.toFixed(2)}`);
  assert.equal(svg.querySelectorAll('#connections line').length, 1, 'eine Verbindungslinie erwartet');

  const overview = document.querySelector('#overview').textContent;
  assert.ok(overview.includes('24 Eck'), `Stangenliste fehlt in Uebersicht: ${overview}`);
  assert.ok(overview.includes('2 Jurte'), 'Jurtenanzahl fehlt');

  const planeBtn = [...document.querySelectorAll('.sym')].find((b) => b.title.startsWith('Seitenplane'));
  assert.ok(planeBtn, 'Seitenplane-Button fehlt');
  planeBtn.click();
  down(400, 300);
  up(400, 300);
  assert.equal(svg.querySelectorAll('#world g.element').length, 3, 'Seitenplane wurde nicht an die Jurte angedockt');
  const planePoly = svg.querySelector('#world g.element polygon');
  assert.ok(planePoly, 'Seitenplane wird nicht als Polygon gerendert');
  assert.ok(document.querySelector('#overview').textContent.includes('Seitenplanen: 1'), 'Plane fehlt in der Stangenliste');
  assert.ok(!document.querySelector('#prop-plane-row').hidden, 'Plane-Props werden nicht angezeigt');

  const chkPlanen = document.querySelector('#chk-layer-planen');
  chkPlanen.checked = false;
  chkPlanen.dispatchEvent(new window.Event('change'));
  assert.equal(svg.querySelectorAll('#world g.element').length, 2, 'Ebene Seitenplanen blendet Plane nicht aus');
  chkPlanen.checked = true;
  chkPlanen.dispatchEvent(new window.Event('change'));
  assert.equal(svg.querySelectorAll('#world g.element').length, 3, 'Ebene Seitenplanen blendet Plane nicht wieder ein');

  const el = svg.querySelector('#world g.element');
  el.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 400, clientY: 300 }));
  up(400, 300);
  assert.ok(!document.querySelector('#props-body').hidden, 'Eigenschaften oeffnet sich nicht');
  assert.ok(document.querySelector('#prop-jurte').textContent.includes('12 Eckstangen'), 'Jurten-Info fehlt');

  window.dispatchEvent(new window.Event('beforeprint'));
  const vb = svg.getAttribute('viewBox').split(' ').map(Number);
  assert.ok((vb[2] === 1123 && vb[3] === 794) || (vb[2] === 794 && vb[3] === 1123), `Druck-Ansicht soll A4 sein, ist ${vb}`);
  assert.ok(!svg.querySelector('.legend') && !svg.querySelector('.compass'), 'Legende/Nordpfeil duerfen nicht mehr gerendert werden');
  const titleBlock = svg.querySelector('.titleblock rect');
  assert.ok(titleBlock && Number(titleBlock.getAttribute('x')) > vb[2] * 0.5, 'Titelblock muss rechts unten kleben');
  assert.ok(svg.querySelector('.scalebar'), 'Maßstab fehlt im Druck');
  window.dispatchEvent(new window.Event('afterprint'));
  assert.ok(svg.querySelector('#world'), 'nach afterprint fehlt die Plan-Ansicht');

  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  assert.equal(svg.querySelectorAll('#world g.element').length, 2, 'Undo entfernt die Seitenplane nicht');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  assert.equal(svg.querySelectorAll('#world g.element').length, 1, 'Undo entfernt die zweite Jurte nicht');

  const viewMode = document.querySelector('#view-mode');
  viewMode.value = 'side';
  viewMode.dispatchEvent(new window.Event('change'));
  assert.ok(svg.textContent.includes('Seitenansicht'), 'Seitenansicht rendert nicht');
  assert.ok(svg.textContent.includes('H 2,90 m'), 'Höhenmaß fehlt in Seitenansicht');
  viewMode.value = 'exploded';
  viewMode.dispatchEvent(new window.Event('change'));
  assert.ok(svg.textContent.includes('Explosionszeichnung'), 'Explosion rendert nicht');
  assert.ok(svg.textContent.includes('12× Eckstangen'), 'Teileliste fehlt');
  viewMode.value = 'plan';
  viewMode.dispatchEvent(new window.Event('change'));
  assert.ok(svg.querySelector('#world'), 'Grundriss nach Wechsel nicht wieder da');

  const cmd = document.querySelector('#cmdline');
  cmd.value = 'ansicht seite';
  cmd.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.ok(svg.textContent.includes('Seitenansicht'), 'Befehlszeile: ansicht seite rendert nicht');
  cmd.value = 'ansicht grundriss';
  cmd.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.ok(svg.querySelector('#world'), 'Befehlszeile: zurueck zu grundriss klappt nicht');
  cmd.value = 'stangenliste';
  cmd.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));

  document.querySelector('#btn-measure').click();
  down(300, 300);
  up(300, 300);
  down(400, 300);
  up(400, 300);
  const mline = svg.querySelector('#measure-line');
  assert.ok(mline, 'Messlinie fehlt nach zwei Klicks');
  assert.ok(mline.textContent.includes('m'), 'Messwert fehlt');
  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
  assert.ok(!svg.querySelector('#measure-line'), 'Esc beendet Messmodus nicht');

  jurteButtons[0].click();
  down(430, 320);
  up(430, 320);
  assert.equal(svg.querySelectorAll('#world g.element').length, 2, 'zweite Jurte fuer Gummiband fehlt');
  jurteButtons[0].click();

  svg.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 450, clientY: 250 }));
  assert.ok(svg.querySelector('#crosshair'), 'Fadenkreuz fehlt');

  svg.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 300, clientY: 250 }));
  svg.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 500, clientY: 400 }));
  assert.ok(svg.querySelector('#sel-rect'), 'Gummiband-Rechteck fehlt');
  svg.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: 500, clientY: 400 }));
  assert.ok(document.querySelector('#status-sel').textContent.includes('ausgewählt'), 'Mehrfachauswahl meldet nicht in Statusleiste');

  const modeFang = document.querySelector('#mode-fang');
  assert.ok(modeFang.classList.contains('on'), 'FANG-Statusbutton fehlt/default an');
  modeFang.click();
  assert.ok(!modeFang.classList.contains('on'), 'FANG toggelt nicht aus');
  assert.ok(document.querySelector('#status-sel').textContent.includes('Fang: aus'), 'Fang-Status fehlt');
  modeFang.click();

  const modeRaster = document.querySelector('#mode-raster');
  assert.ok(modeRaster.classList.contains('on'), 'RASTER-Button fehlt');
  modeRaster.click();
  assert.ok(!modeRaster.classList.contains('on'), 'RASTER toggelt nicht');
  modeRaster.click();

  assert.ok(document.querySelectorAll('#menubar .menu').length >= 5, 'Menüleiste fehlt');
  assert.ok(document.querySelector('#ruler-x-svg').childNodes.length > 0, 'Lineal X rendert keine Striche');
  assert.ok(document.querySelector('#ruler-y-svg').childNodes.length > 0, 'Lineal Y rendert keine Striche');

  const ansichtMenu = [...document.querySelectorAll('#menubar .menu')].find((m) => m.textContent.includes('Ansicht'));
  const seiteBtn = [...ansichtMenu.querySelectorAll('button')].find((b) => b.dataset.cmd === 'ansicht seite');
  seiteBtn.click();
  assert.ok(svg.textContent.includes('Seitenansicht'), 'Menü ansicht seite rendert nicht');
  const grundrissBtn = [...ansichtMenu.querySelectorAll('button')].find((b) => b.dataset.cmd === 'ansicht grundriss');
  grundrissBtn.click();
  assert.ok(svg.querySelector('#world'), 'Menü ansicht grundriss stellt nicht zurück');
});
