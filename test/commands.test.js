import test from 'node:test';
import assert from 'node:assert/strict';
import { execCommand, COMMANDS } from '../js/commands.js';

function mockActions() {
  const calls = [];
  const rec = (name) => (...args) => {
    calls.push([name, ...args]);
    return { ok: true, message: name };
  };
  return {
    calls,
    actions: {
      place: rec('place'), neu: rec('neu'), beispiel: rec('beispiel'), speichern: rec('speichern'),
      oeffnen: rec('oeffnen'), pdf: rec('pdf'), drucken: rec('drucken'),
      zoomPct: rec('zoomPct'), zoomFit: rec('zoomFit'), ansicht: rec('ansicht'), ebene: rec('ebene'),
      messen: rec('messen'), info: rec('info'), stangenliste: rec('stangenliste'),
      loeschen: rec('loeschen'), duplizieren: rec('duplizieren'), undo: rec('undo'), redo: rec('redo'),
      kopieren: rec('kopieren'), einfuegen: rec('einfuegen'), alle: rec('alle'), version: rec('version'),
      cad: rec('cad'),
      stangenlisteCopy: rec('stangenlisteCopy'),
      wiki: rec('wiki'),
    },
  };
}

test('hilfe listet Befehle', () => {
  const { actions } = mockActions();
  const r = execCommand('hilfe', actions);
  assert.ok(r.ok);
  assert.ok(r.message.includes('ansicht'));
  assert.ok(r.message.includes('stangenliste'));
  assert.ok(COMMANDS.length >= 15);
});

test('Symbolnamen starten Platziermodus', () => {
  const { calls, actions } = mockActions();
  const r = execCommand('gigajurte', actions);
  assert.deepEqual(calls, [['place', 'gigajurte']]);
  assert.ok(r.ok);
});

test('ansicht/ebene/zoom parsen Argumente', () => {
  const { calls, actions } = mockActions();
  execCommand('ansicht seite', actions);
  execCommand('ansicht explosion', actions);
  execCommand('ebene planen aus', actions);
  execCommand('ebene bemaßung an', actions);
  execCommand('zoom 150', actions);
  execCommand('zoom anpassen', actions);
  assert.deepEqual(calls, [
    ['ansicht', 'side'],
    ['ansicht', 'exploded'],
    ['ebene', 'planes', false],
    ['ebene', 'dims', true],
    ['zoomPct', 150],
    ['zoomFit'],
  ]);
});

test('pdf-Befehl, png/svg sind entfernt', () => {
  const { calls, actions } = mockActions();
  execCommand('pdf', actions);
  assert.deepEqual(calls, [['pdf']]);
  assert.equal(execCommand('png', actions).ok, false);
  assert.equal(execCommand('svg', actions).ok, false);
});

test('ungueltige Befehle melden Fehler', () => {
  const { calls, actions } = mockActions();
  assert.equal(execCommand('bla', actions).ok, false);
  assert.equal(execCommand('ansicht mond', actions).ok, false);
  assert.equal(execCommand('ebene foo an', actions).ok, false);
  assert.equal(execCommand('zoom abc', actions).ok, false);
  assert.equal(execCommand('', actions), null);
  assert.equal(calls.length, 0);
});

test('wiki-Befehl öffnet das Jurtenland-Wiki', () => {
  const { calls, actions } = mockActions();
  execCommand('wiki', actions);
  assert.deepEqual(calls, [['wiki']]);
});

test('stangenliste kopieren ruft Copy-Action', () => {
  const { calls, actions } = mockActions();
  execCommand('stangenliste kopieren', actions);
  execCommand('stangenliste', actions);
  assert.deepEqual(calls, [['stangenlisteCopy'], ['stangenliste']]);
});

test('Aktionen wie neu/speichern/undo werden durchgereicht', () => {
  const { calls, actions } = mockActions();
  execCommand('beispiel dreier', actions);
  execCommand('neu', actions);
  execCommand('speichern', actions);
  execCommand('undo', actions);
  execCommand('messen', actions);
  execCommand('stangenliste', actions);
  execCommand('info', actions);
  execCommand('drucken', actions);
  assert.deepEqual(calls.map((c) => c[0]), ['beispiel', 'neu', 'speichern', 'undo', 'messen', 'stangenliste', 'info', 'drucken']);
  assert.equal(calls[0][1], 'dreier');
});

test('kopieren/einfuegen/alle werden durchgereicht', () => {
  const { calls, actions } = mockActions();
  execCommand('kopieren', actions);
  execCommand('copy', actions);
  execCommand('einfuegen', actions);
  execCommand('paste', actions);
  execCommand('alle', actions);
  assert.deepEqual(calls, [['kopieren'], ['kopieren'], ['einfuegen'], ['einfuegen'], ['alle']]);
});

test('version/ueber ruft die Version-Action', () => {
  const { calls, actions } = mockActions();
  const r = execCommand('version', actions);
  execCommand('ueber', actions);
  execCommand('about', actions);
  assert.deepEqual(calls, [['version'], ['version'], ['version']]);
  assert.ok(r.ok);
});

test('cad oeffnet die Wiki-CAD-Seite', () => {
  const { calls, actions } = mockActions();
  const r = execCommand('cad', actions);
  assert.deepEqual(calls, [['cad']]);
  assert.ok(r.ok);
});
