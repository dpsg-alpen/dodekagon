import test from 'node:test';
import assert from 'node:assert/strict';
import { SYMBOLS, CATEGORIES, jurteSideLength, jurteArea, isJurteType, isOvalType, ovalSize, cornerCount } from '../js/symbols.js';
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

test('Oval-Varianten: Theaterjurte/Langkohte – Segment à 157 cm, Flaeche ~+9 m² pro Segment', () => {
  assert.ok(isOvalType('theaterjurte') && isOvalType('langkohte') && !isOvalType('jurte'));
  assert.ok(isJurteType('theaterjurte'), 'Oval muss Jurte sein (Stückliste/Ansichten)');
  const s1 = ovalSize('theaterjurte', 1);
  assert.ok(Math.abs(s1.w - 7.65) < 0.01 && Math.abs(s1.h - 6.08) < 0.01, `1 Segment: ${s1.w}x${s1.h} (Wiki: 765 cm)`);
  assert.ok(Math.abs(ovalSize('theaterjurte', 3).w - 10.79) < 0.01, '3 Segmente = 1079 cm (Wiki)');
  const a1 = jurteArea('theaterjurte', ...Object.values(ovalSize('theaterjurte', 1)));
  const a2 = jurteArea('theaterjurte', ...Object.values(ovalSize('theaterjurte', 2)));
  assert.ok(Math.abs((a2 - a1) - 9.5) < 0.1, `+1 Segment soll ~9 m² ergeben (Wiki), ist ${(a2 - a1).toFixed(2)}`);
  assert.ok(a1 > jurteArea('jurte', 6, 6), 'Oval groesser als runde Jurte');
  assert.equal(cornerCount({ type: 'theaterjurte', segs: 2 }), 12 + 4, '2 Segmente = +4 Stangen');
  assert.equal(cornerCount({ type: 'jurte' }), 12);
  assert.equal(jurteSideLength('theaterjurte'), 1.57);
  const nodes = SYMBOLS.theaterjurte.draw(h, { w: 7.65, h: 6.08, color: '#d0913a', label: '', segs: 1 });
  assert.ok(nodes.some((n) => n.tag === 'polygon'), 'Oval-Grundriss fehlt');
  assert.equal(nodes.filter((n) => n.tag === 'circle').length, 16, '14 Stangen-Punkte (12+2×1 Segment) + 2 Mittelstangen erwartet');
});

test('Jurtenfamilie: Kohte 4,1m/4, Jurte 6m/12, Superjurte 8m/16, Gigajurte 9m/18', () => {
  const check = (type, size, corners) => {
    const s = SYMBOLS[type];
    assert.ok(s, `${type} fehlt`);
    assert.equal(s.defaultSize.w, size);
    assert.equal(s.jurteCorners, corners);
    const nodes = s.draw(h, { w: size, h: size, color: s.color, label: '' });
    assert.equal(nodes.find((n) => n.tag === 'polygon').attrs.points.split(' ').length, corners);
  };
  check('kohte', 4.1, 4);
  check('jurte', 6, 12);
  check('superjurte', 8, 16);
  check('gigajurte', 9, 18);
});

test('Palette ist auf Jurten-Konstruktion reduziert', () => {
  for (const t of ['kohte', 'jurte', 'superjurte', 'gigajurte', 'seitenplane', 'doppelplane', 'abdeckplane', 'dreieck', 'text', 'pfeil', 'feld']) {
    assert.ok(SYMBOLS[t], `Symbol fehlt: ${t}`);
  }
  assert.ok(!SYMBOLS.kreis, 'Kreis-Symbol soll entfernt sein (redundant zur Jurte)');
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
