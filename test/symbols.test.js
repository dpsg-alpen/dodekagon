import test from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLS, CATEGORIES, jurteSideLength, jurteArea, isJurteType } from '../js/symbols.js';
import { h } from '../js/spec.js';

const categoryIds = new Set(CATEGORIES.map((c) => c.id));

test('jedes Symbol hat vollständige Metadaten', () => {
  for (const [type, sym] of Object.entries(SYMBOLS)) {
    assert.ok(sym.label, `${type}: label fehlt`);
    assert.ok(categoryIds.has(sym.category), `${type}: unbekannte Kategorie ${sym.category}`);
    assert.ok(sym.defaultSize.w > 0 && sym.defaultSize.h > 0, `${type}: defaultSize ungültig`);
    assert.match(sym.color, /^#[0-9a-fA-F]{6}$/, `${type}: color ungültig`);
    assert.equal(typeof sym.draw, 'function', `${type}: draw fehlt`);
  }
});

test('draw liefert Knoten-Spezifikationen', () => {
  for (const [type, sym] of Object.entries(SYMBOLS)) {
    const nodes = sym.draw(h, { w: sym.defaultSize.w, h: sym.defaultSize.h, color: sym.color, label: 'X' });
    assert.ok(Array.isArray(nodes), `${type}: draw muss Array liefern`);
    for (const n of nodes) {
      assert.equal(typeof n.tag, 'string', `${type}: Knoten ohne tag`);
      assert.equal(typeof n.attrs, 'object', `${type}: Knoten ohne attrs`);
      assert.ok(Array.isArray(n.children), `${type}: Knoten ohne children`);
    }
  }
});

test('Jurtenfamilie: Jurte 6m/12, Superjurte 8m/16, Gigajurte 9m/18 als echte n-Ecke', () => {
  const check = (type, size, corners) => {
    const s = SYMBOLS[type];
    assert.ok(s, `${type} fehlt`);
    assert.equal(s.defaultSize.w, size);
    assert.equal(s.defaultSize.h, size);
    assert.equal(s.jurteCorners, corners);
    const nodes = s.draw(h, { w: size, h: size, color: s.color, label: '' });
    const poly = nodes.find((n) => n.tag === 'polygon');
    assert.equal(poly.attrs.points.split(' ').length, corners, `${type}: Eckenzahl`);
    assert.equal(nodes.filter((n) => n.tag === 'circle' && n.attrs.cx !== 0).length, corners, `${type}: Eckstangen`);
    assert.equal(nodes.filter((n) => n.tag === 'circle' && n.attrs.cx === 0).length, 1, `${type}: Mittelstange`);
    assert.equal(nodes.filter((n) => n.tag === 'line').length, corners, `${type}: Speichen`);
  };
  check('jurte', 6, 12);
  check('superjurte', 8, 16);
  check('gigajurte', 9, 18);
});

test('Palette ist auf Jurten-Konstruktion reduziert', () => {
  for (const t of ['jurte', 'superjurte', 'gigajurte', 'seitenplane', 'doppelplane', 'text', 'pfeil', 'feld', 'kreis']) {
    assert.ok(SYMBOLS[t], `Symbol fehlt: ${t}`);
  }
  for (const t of ['zelt', 'kohtenplatz', 'lagerfeuer', 'buehne', 'kueche', 'sanitaer', 'see', 'wald', 'weg', 'eingang', 'parkplatz', 'absperrung']) {
    assert.ok(!SYMBOLS[t], `Lageplan-Symbol soll entfernt sein: ${t}`);
  }
  assert.equal(CATEGORIES.length, 3);
  assert.ok(isJurteType('gigajurte') && !isJurteType('pfeil') && !isJurteType('seitenplane'));
});

test('Jurten-Masse: Seitenlaenge ca. 1,55 m, Flaechen plausibel', () => {
  assert.ok(Math.abs(jurteSideLength('jurte', 6, 6) - 1.553) < 0.01);
  assert.ok(Math.abs(jurteSideLength('superjurte', 8, 8) - 1.561) < 0.01);
  assert.ok(Math.abs(jurteSideLength('gigajurte', 9, 9) - 1.563) < 0.01);
  assert.ok(Math.abs(jurteArea('jurte', 6, 6) - 27.0) < 0.1);
  assert.ok(jurteArea('pfeil', 12, 1.5) === 0);
});
