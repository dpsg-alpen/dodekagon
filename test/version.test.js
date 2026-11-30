import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { APP_NAME, APP_VERSION } from '../js/version.js';

test('Version: zentrale Quelle ist semver und zu package.json synchron', () => {
  const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8'));
  assert.equal(APP_NAME, 'Dodekagon');
  assert.match(APP_VERSION, /^\d+\.\d+\.\d+$/, `APP_VERSION soll semver sein, ist „${APP_VERSION}“`);
  assert.equal(APP_VERSION, pkg.version, 'js/version.js APP_VERSION muss zu "version" in package.json passen');
});

test('Version: wird in index.html (Statusleiste + Hilfe-Menü) angezeigt', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  assert.ok(html.includes('id="status-version"'), '#status-version fehlt in index.html');
  assert.ok(html.includes('data-cmd="version"'), 'Hilfe-Menüeintrag „version“ fehlt');
});
