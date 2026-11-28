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

test('Smoke: App bootet, Palette gefuellt, Kartenmodus rendert Kacheln, Platzieren + Undo, Kartenflaeche uebernehmen', async () => {
  const { window, document, svg } = bootApp();
  await import('../js/app.js');

  assert.ok(document.querySelectorAll('.sym').length >= 20, 'Palette wurde nicht aufgebaut');
  assert.ok(svg.querySelector('#world'), 'Plan-Ansicht fehlt nach Init');

  document.querySelector('#btn-map').click();
  assert.ok(document.body.classList.contains('map-mode'), 'map-mode Klasse fehlt nach Klick auf Karte');
  const imgs = svg.querySelectorAll('#map-layer image');
  assert.ok(imgs.length >= 9, `keine Kacheln im DOM (${imgs.length})`);
  const href = imgs[0].getAttribute('href');
  assert.match(href, /^https:\/\/tile\.openstreetmap\.org\/13\/\d+\/\d+\.png$/, `href kaputt: ${href}`);
  assert.equal(imgs[0].getAttributeNS('http://www.w3.org/1999/xlink', 'href'), href, 'xlink:href fehlt/abweichend');
  assert.ok(svg.querySelector('#map-overlay'), 'Karten-Overlay fehlt');
  assert.ok(svg.textContent.includes('OpenStreetMap'), 'Attribution fehlt');

  document.querySelector('#btn-select-area').click();
  const down = (x, y) => svg.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: x, clientY: y }));
  const move = (x, y) => svg.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: x, clientY: y }));
  const up = (x, y) => svg.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: x, clientY: y }));
  down(300, 200);
  move(500, 350);
  up(500, 350);
  assert.ok(svg.querySelector('#map-overlay rect'), 'Auswahlrechteck fehlt nach Drag');
  assert.ok(!document.querySelector('#btn-apply-area').disabled, 'Uebernehmen-Button bleibt deaktiviert');

  document.querySelector('#btn-apply-area').click();
  assert.ok(!document.body.classList.contains('map-mode'), 'Kartenmodus wurde nicht verlassen');
  const bgImgs = svg.querySelectorAll('#map-bg image');
  assert.ok(bgImgs.length >= 4, `Hintergrundkarte fehlt im Plan (${bgImgs.length} Bilder)`);
  assert.match(bgImgs[0].getAttribute('href'), /^https:\/\/tile\.openstreetmap\.org\//);

  const jurteBtn = [...document.querySelectorAll('.sym')].find((b) => b.title.startsWith('Jurte'));
  assert.ok(jurteBtn, 'Jurte-Button fehlt');
  jurteBtn.click();
  const before = svg.querySelectorAll('#world g.element').length;
  down(400, 300);
  up(400, 300);
  const after = svg.querySelectorAll('#world g.element').length;
  assert.equal(after, before + 1, 'Platzieren per Klick hat nicht funktioniert');
  const overview = document.querySelector('#overview').textContent;
  assert.ok(overview.includes('Jurte (6 m)') && overview.includes('12 Stangen'), `Uebersicht fehlt Jurte: ${overview}`);
  assert.ok(overview.includes('Element(e)'), 'Uebersicht ohne Gesamtzahl');

  const el = svg.querySelector('#world g.element');
  el.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 400, clientY: 300 }));
  svg.dispatchEvent(new window.MouseEvent('pointerup', { bubbles: true, clientX: 400, clientY: 300 }));
  assert.ok(!document.querySelector('#props-body').hidden, 'Eigenschaften-Panel oeffnet sich nicht bei Auswahl');

  window.dispatchEvent(new window.Event('beforeprint'));
  const vb = svg.getAttribute('viewBox').split(' ').map(Number);
  assert.ok((vb[2] === 1123 && vb[3] === 794) || (vb[2] === 794 && vb[3] === 1123), `Druck-Ansicht soll A4 sein, ist ${vb}`);
  const legendRect = svg.querySelector('.legend rect');
  assert.ok(legendRect, 'Legende fehlt im Druck-Render');
  assert.ok(Number(legendRect.getAttribute('x')) > vb[2] * 0.5, 'Legende muss rechts am Rand kleben, nicht mittig');
  const compass = svg.querySelector('.compass circle');
  assert.ok(compass && Number(compass.getAttribute('cx')) < 100, 'Nordpfeil muss links oben kleben');
  window.dispatchEvent(new window.Event('afterprint'));
  assert.ok(svg.querySelector('#world'), 'nach afterprint fehlt die Plan-Ansicht');

  window.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'z', ctrlKey: true, bubbles: true }));
  assert.equal(svg.querySelectorAll('#world g.element').length, before, 'Undo stellt Element nicht wieder her');
});
