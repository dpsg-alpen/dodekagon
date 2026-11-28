import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');

function exportedNames(src) {
  const names = new Set();
  for (const m of src.matchAll(/export\s+(?:const|function|class|let|var|async\s+function)\s+([A-Za-z0-9_$]+)/g)) names.add(m[1]);
  for (const m of src.matchAll(/export\s*\{([^}]*)\}/g)) {
    for (const part of m[1].split(',')) {
      const name = part.trim().split(/\s+as\s+/).pop().trim();
      if (name) names.add(name);
    }
  }
  return names;
}

test('app.js verwendet nur Exporte, die render/model/map wirklich bereitstellen', () => {
  const app = read('../js/app.js');
  const modules = { R: read('../js/render.js'), M: read('../js/model.js'), MAP: read('../js/map.js') };
  const exportsOf = Object.fromEntries(Object.entries(modules).map(([k, v]) => [k, exportedNames(v)]));
  const used = [...app.matchAll(/\b(R|M|MAP)\.([A-Za-z0-9_$]+)/g)].map((m) => [m[1], m[2]]);
  assert.ok(used.length > 10, 'Test soll tatsächlich Referenzen finden');
  for (const [ns, name] of used) {
    assert.ok(exportsOf[ns].has(name), `${ns}.${name} wird in app.js benutzt, ist aber nicht exportiert`);
  }
});

test('alle in app.js verwendeten #ids existieren in index.html', () => {
  const app = read('../js/app.js');
  const html = read('../index.html');
  const ids = [...new Set([...app.matchAll(/\$\('#([A-Za-z0-9_-]+)'\)/g)].map((m) => m[1]))];
  assert.ok(ids.length > 20, 'Test soll tatsächlich IDs finden');
  for (const id of ids) {
    assert.ok(html.includes(`id="${id}"`), `#${id} fehlt in index.html`);
  }
});

test('index.html lädt app.js als Modul und die referenzierten Dateien existieren', () => {
  const html = read('../index.html');
  assert.match(html, /<script type="module" src="js\/app\.js">/);
  for (const f of ['js/app.js', 'js/render.js', 'js/model.js', 'js/map.js', 'js/symbols.js', 'js/spec.js', 'css/style.css']) {
    read(`../${f}`);
  }
});
