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

  // UX: Ziffern-Shortcut + Ghost-Vorschau im Platziermodus
  const key = (k, opts = {}) => window.dispatchEvent(new window.KeyboardEvent('keydown', { key: k, bubbles: true, ...opts }));
  key('2'); // SYMBOLS-Reihenfolge: 1=Kohte, 2=Jurte
  assert.equal(document.querySelectorAll('.sym.active').length, 1, 'Zifferntaste aktiviert kein Palette-Werkzeug');
  svg.dispatchEvent(new window.MouseEvent('pointermove', { bubbles: true, clientX: 460, clientY: 260 }));
  assert.ok(svg.querySelector('#ghost'), 'Ghost-Vorschau fehlt im Platziermodus');
  key('Escape');
  assert.ok(!svg.querySelector('#ghost'), 'Ghost bleibt nach Esc sichtbar');

  // UX: Strg+A / Strg+C / Strg+V
  const countBefore = svg.querySelectorAll('#world g.element').length;
  key('a', { ctrlKey: true });
  assert.ok(document.querySelector('#status-sel').textContent.includes('ausgewählt'), 'Strg+A wählt nicht alles aus');
  key('c', { ctrlKey: true });
  key('v', { ctrlKey: true });
  assert.equal(svg.querySelectorAll('#world g.element').length, countBefore * 2, 'Strg+V fügt die kopierte Auswahl nicht ein');
  assert.ok(!document.querySelector('#btn-undo').disabled, 'Undo-Button nach Änderungen nicht aktiv');

  // UX: Zoom-Label klick = 100 %
  document.querySelector('#btn-zoom-in').click();
  document.querySelector('#zoom-label').click();
  assert.equal(document.querySelector('#zoom-label').textContent.trim(), '100 %', 'Zoom-Label stellt nicht auf 100 %');

  // UX: Messergebnis dauerhaft in der Statusleiste
  document.querySelector('#btn-measure').click();
  down(300, 300);
  up(300, 300);
  down(360, 340);
  up(360, 340);
  const mStatus = document.querySelector('#status-measure').textContent;
  assert.ok(mStatus.includes('△') && mStatus.includes('Δx'), `Messwert fehlt in Statusleiste: „${mStatus}“`);
  key('Escape');
  assert.equal(document.querySelector('#status-measure').textContent, '', 'Messwert bleibt nach Esc in der Statusleiste');

  // UX: Jurte-Eigenschaften zeigen Ø statt Breite/Höhe
  const elNode = svg.querySelector('#world g.element');
  elNode.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 400, clientY: 300 }));
  up(400, 300);
  assert.equal(document.querySelector('#prop-w-label').textContent, 'Ø (m)', 'Jurte zeigt nicht Ø (m) an');
  assert.ok(document.querySelector('#prop-h-row').hidden, 'Höhen-Feld bei Jurte nicht versteckt');

  // UX: Kontextmenü (Rechtsklick) auf Fläche und auf Element
  svg.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, clientX: 200, clientY: 200 }));
  const ctx = document.querySelector('#ctxmenu');
  assert.ok(ctx && !ctx.hidden, 'Kontextmenü öffnet nicht');
  const allBtn = [...ctx.querySelectorAll('button')].find((b) => b.textContent.includes('Alles auswählen'));
  assert.ok(allBtn, '„Alles auswählen“ fehlt im Kontextmenü');
  allBtn.click();
  assert.ok(ctx.hidden, 'Kontextmenü schließt nicht nach Klick');
  assert.ok(document.querySelector('#status-sel').textContent.includes('ausgewählt'), 'Kontextmenü: Alles auswählen schlägt fehl');

  const countBeforeCtx = svg.querySelectorAll('#world g.element').length;
  key('Escape'); // Auswahl zurücksetzen, damit das Element-Kontextmenü nur 1 Element kopiert
  const elNode2 = svg.querySelector('#world g.element');
  elNode2.dispatchEvent(new window.MouseEvent('contextmenu', { bubbles: true, clientX: 400, clientY: 300 }));
  assert.ok(!ctx.hidden && ctx.textContent.includes('Kopieren'), 'Element-Kontextmenü fehlt');
  const kopBtn = [...ctx.querySelectorAll('button')].find((b) => b.textContent.includes('Kopieren'));
  kopBtn.click();
  key('v', { ctrlKey: true });
  assert.equal(svg.querySelectorAll('#world g.element').length, countBeforeCtx + 1, 'Kopieren+Einfügen über Kontextmenü schlägt fehl');

  // UX: Doppelklick in der Elementliste zentriert und wählt aus
  const row = document.querySelector('#element-list .list-row');
  assert.ok(row, 'Elementliste ist leer');
  row.dispatchEvent(new window.MouseEvent('dblclick', { bubbles: true }));
  assert.ok(document.querySelector('#status-sel').textContent.trim().length > 0, 'Doppelklick in Elementliste wählt nicht aus');

  // UX: Redo-Button nach Undo aktiv
  key('z', { ctrlKey: true });
  assert.ok(!document.querySelector('#btn-redo').disabled, 'Redo-Button nach Undo nicht aktiv');

  // Version: Statusleiste, Hilfe-Menü, Befehlszeile
  const sv = document.querySelector('#status-version');
  assert.ok(/^v\d+\.\d+\.\d+$/.test(sv.textContent.trim()), `Versionsanzeige in Statusleiste fehlt: „${sv.textContent}“`);
  sv.click();
  assert.ok(document.querySelector('#toast').textContent.includes(sv.textContent.trim()), 'Klick auf Version zeigt keinen Toast');
  assert.ok(document.querySelector('#menubar button[data-cmd="version"]'), 'Hilfe-Menü: Versionseintrag fehlt');
  const cmdV = document.querySelector('#cmdline');
  cmdV.value = 'version';
  cmdV.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Enter', bubbles: true }));
  assert.ok(document.querySelector('#toast').textContent.includes(sv.textContent.trim()), 'Befehl „version“ zeigt Version nicht an');

  // Responsive: bei kleiner Fensterbreite (jsdom: 1024px) ist das Panel zugeklappt, Toggle schaltet um
  assert.ok(document.body.classList.contains('sidebar-hidden'), 'Panel soll bei 1024px standardmaessig zugeklappt sein');
  assert.ok(!document.body.classList.contains('palette-hidden'), 'Palette soll bei 1024px standardmaessig offen sein');
  document.querySelector('#btn-sidebar').click();
  assert.ok(!document.body.classList.contains('sidebar-hidden'), 'Panel-Toggle oeffnet das Panel nicht');
  document.querySelector('#btn-sidebar').click();
  assert.ok(document.body.classList.contains('sidebar-hidden'), 'Panel-Toggle klappt nicht wieder zu');

  // Seitenansicht: viewBox in px, Schriftgroessen klein (nicht mehr „alles riesig“)
  const vm = document.querySelector('#view-mode');
  vm.value = 'side';
  vm.dispatchEvent(new window.Event('change'));
  const vbSide = svg.getAttribute('viewBox').split(' ').map(Number);
  assert.ok(vbSide[2] >= 300 && vbSide[2] <= 4000 && vbSide[3] >= 200 && vbSide[3] <= 4000, `Seitenansicht viewBox ${vbSide[2]}x${vbSide[3]} px`);
  const maxFs = Math.max(...[...svg.querySelectorAll('#special text')].map((t) => Number(t.getAttribute('font-size'))));
  assert.ok(maxFs <= 20, `Seitenansicht: groesste Schrift ${maxFs} px`);
  assert.ok(svg.querySelectorAll('#special polygon').length >= 1, 'Abdeckplane-Kappe fehlt in der Seitenansicht');
  assert.ok(svg.querySelectorAll('#special circle[stroke-dasharray]').length >= 1, 'Rauchloch-Oeffnung fehlt in der Seitenansicht');
  assert.ok(svg.textContent.includes('ohne Planen'), 'Hinweis „ohne Planen“ fehlt in der Seitenansicht (keine Planen an den Jurten)');
  vm.value = 'exploded';
  vm.dispatchEvent(new window.Event('change'));
  const vbExpl = svg.getAttribute('viewBox').split(' ').map(Number);
  assert.ok(vbExpl[2] >= 300 && vbExpl[2] <= 4000, `Explosion viewBox-Breite ${vbExpl[2]} px`);
  vm.value = 'plan';
  vm.dispatchEvent(new window.Event('change'));
  assert.ok(svg.querySelector('#world'), 'Grundriss nach Sonderansichten nicht wieder da');

  // Seitenansicht mit mehreren Jurten: Uebersicht zeigt ALLE Jurten, Klick waehlt einzelne aus
  key('Escape'); // Auswahl leeren -> Uebersicht
  vm.value = 'side';
  vm.dispatchEvent(new window.Event('change'));
  const multiGroups = svg.querySelectorAll('#special g[data-jurte-id]');
  assert.ok(multiGroups.length >= 2, `Seitenansicht soll alle Jurten zeigen, zeigt ${multiGroups.length}`);
  assert.ok(svg.textContent.includes('Jurten'), 'Uebersichts-Titel „Seitenansicht – n Jurten“ fehlt');
  const firstJ = svg.querySelector('#special g[data-jurte-id]');
  firstJ.dispatchEvent(new window.MouseEvent('pointerdown', { bubbles: true, clientX: 100, clientY: 100 }));
  assert.ok(svg.textContent.includes('Seitenansicht – Jurte'), 'Klick auf Jurte in Seitenansicht waehlt nicht die Einzelansicht');
  key('Escape');
  assert.ok(svg.querySelectorAll('#special g[data-jurte-id]').length >= 2, 'Nach Esc soll wieder die Uebersicht kommen');
  vm.value = 'plan';
  vm.dispatchEvent(new window.Event('change'));
  assert.ok(svg.querySelector('#world'), 'Grundriss nach Seitenansicht-Uebersicht nicht wieder da');

  // Wiki-CAD-Daten: Fensterplane platzieren + Abspannung umschalten
  const fensterBtn = [...document.querySelectorAll('.sym')].find((b) => b.title.startsWith('Fensterplane'));
  assert.ok(fensterBtn, 'Fensterplane fehlt in der Palette');
  fensterBtn.click();
  down(400, 300);
  up(400, 300);
  assert.ok(document.querySelector('#overview').textContent.includes('Fensterstück'), 'Fensterstück fehlt in der Stückliste');
  assert.ok(document.querySelector('#overview').textContent.includes('165×51 cm'), 'Fenster-Maß 165×51 fehlt in der Stückliste');
  fensterBtn.click();

  const jurteRow = [...document.querySelectorAll('#element-list .list-row')].find((b) => b.textContent.startsWith('Jurte'));
  assert.ok(jurteRow, 'keine Jurte in der Elementliste');
  jurteRow.click();
  const chkAb = document.querySelector('#prop-abspannung');
  assert.ok(!document.querySelector('#prop-abspannung-row').hidden, 'Abspannung-Zeile fehlt bei Jurte');
  chkAb.checked = true;
  chkAb.dispatchEvent(new window.Event('change'));
  assert.equal(svg.querySelectorAll('#guylines line').length, 12, 'Abspannung soll 12 Leinen (1 pro Eckstange) zeichnen');
  chkAb.checked = false;
  chkAb.dispatchEvent(new window.Event('change'));
  assert.equal(svg.querySelectorAll('#guylines line').length, 0, 'Abspannung-Ausblenden zeichnet keine Leinen mehr');

  // Varianten: Theaterjurte (oval) platzieren + Segmente aendern
  const thBtn = [...document.querySelectorAll('.sym')].find((b) => b.title.startsWith('Theaterjurte'));
  assert.ok(thBtn, 'Theaterjurte fehlt in der Palette');
  const langBtn = [...document.querySelectorAll('.sym')].find((b) => b.title.startsWith('Langkohte'));
  assert.ok(langBtn, 'Langkohte fehlt in der Palette');
  const beforeEls = svg.querySelectorAll('#world g.element').length;
  thBtn.click();
  down(500, 250);
  up(500, 250);
  assert.equal(svg.querySelectorAll('#world g.element').length, beforeEls + 1, 'Theaterjurte wurde nicht platziert');
  assert.ok(document.querySelector('#overview').textContent.includes('Theaterjurte'), 'Theaterjurte fehlt in der Uebersicht');
  thBtn.click();
  const thRow = [...document.querySelectorAll('#element-list .list-row')].find((b) => b.textContent.startsWith('Theaterjurte'));
  thRow.click();
  assert.ok(!document.querySelector('#prop-segs-row').hidden, 'Segmente-Zeile fehlt bei Oval-Jurte');
  assert.ok(document.querySelector('#prop-w-row').hidden, 'Breite-Zeile soll bei Oval ausgeblendet sein');
  const segs = document.querySelector('#prop-segs');
  segs.value = '3';
  segs.dispatchEvent(new window.Event('change'));
  assert.ok(document.querySelector('#prop-jurte').textContent.includes('3 Segment'), 'Segment-Anzeige fehlt: ' + document.querySelector('#prop-jurte').textContent);

  // Kohte-Variante wechseln (S70/99 -> S00/52)
  const kohteBtn = [...document.querySelectorAll('.sym')].find((b) => b.title.startsWith('Kohte ('));
  kohteBtn.click();
  down(600, 250);
  up(600, 250);
  kohteBtn.click();
  const kohteRow = [...document.querySelectorAll('#element-list .list-row')].find((b) => b.textContent.startsWith('Kohte'));
  kohteRow.click();
  assert.ok(!document.querySelector('#prop-kohte-row').hidden, 'Kohte-Varianten-Zeile fehlt');
  const ksw = document.querySelector('#prop-kohte-sw');
  assert.equal(ksw.value, 's70', 'Default S70/99 erwartet');
  ksw.value = 's00';
  ksw.dispatchEvent(new window.Event('change'));
  assert.equal(ksw.value, 's00', 'Kohte-Variante wechselt nicht');
});
