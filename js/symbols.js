import { h } from './spec.js';

export const CATEGORIES = [
  { id: 'unterkunft', label: 'Zelte, Jurten & Unterkünfte' },
  { id: 'infrastruktur', label: 'Lager-Infrastruktur' },
  { id: 'gelaende', label: 'Gelände & Natur' },
  { id: 'markierung', label: 'Markierungen & Text' },
];

function shape(el, extra = {}) {
  return { fill: el.color, 'fill-opacity': 0.3, stroke: el.color, 'stroke-width': 0.35, ...extra };
}

function labelText(el, text, factor = 0.42) {
  return h('text', {
    x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central',
    'font-size': Math.min(el.w, el.h) * factor, 'font-family': 'sans-serif', fill: '#1f2937', stroke: 'none',
  }, [text]);
}

function jurteSymbol(label, corners, sizeM, color) {
  return {
    label,
    category: 'unterkunft',
    defaultSize: { w: sizeM, h: sizeM },
    defaultLabel: label,
    color,
    jurteCorners: corners,
    draw(h, el) {
      const r = Math.min(el.w, el.h) / 2;
      const n = corners;
      const step = 360 / n;
      const cornerPt = (i) => {
        const a = ((-90 + i * step) * Math.PI) / 180;
        return { x: Math.cos(a) * r, y: Math.sin(a) * r };
      };
      const pts = [];
      for (let i = 0; i < n; i++) {
        const c = cornerPt(i);
        pts.push(`${c.x.toFixed(3)},${c.y.toFixed(3)}`);
      }
      const kids = [
        h('polygon', { points: pts.join(' '), ...shape(el, { 'fill-opacity': 0.22, 'stroke-width': 0.45 }) }),
      ];
      for (let i = 0; i < n; i++) {
        const c = cornerPt(i);
        kids.push(h('line', { x1: 0, y1: 0, x2: c.x, y2: c.y, stroke: el.color, 'stroke-width': 0.12, 'stroke-opacity': 0.35 }));
      }
      kids.push(h('circle', { cx: 0, cy: 0, r: Math.max(r * 0.13, 0.3), fill: el.color, stroke: '#fff', 'stroke-width': 0.08 }));
      for (let i = 0; i < n; i++) {
        const c = cornerPt(i);
        kids.push(h('circle', { cx: c.x, cy: c.y, r: Math.max(r * 0.1, 0.22), fill: el.color, stroke: '#fff', 'stroke-width': 0.06 }));
      }
      return kids;
    },
  };
}

export const SYMBOLS = {
  jurte: jurteSymbol('Jurte (6 m)', 12, 6, '#c07f2e'),
  superjurte: jurteSymbol('Superjurte (8 m)', 16, 8, '#b0532f'),
  gigajurte: jurteSymbol('Gigajurte (9 m)', 18, 9, '#8a5fc0'),
  zelt: {
    label: 'Zelt (SG30)', category: 'unterkunft', defaultSize: { w: 5, h: 6 }, color: '#4e7fc0',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) }),
        h('line', { x1: -el.w / 2, y1: 0, x2: el.w / 2, y2: 0, stroke: el.color, 'stroke-width': 0.25 }),
        h('polygon', { points: `-1.1,${el.h / 2} 1.1,${el.h / 2} 0,${el.h / 2 - 1.8}`, fill: el.color, stroke: 'none' }),
      ];
    },
  },
  kohtenplatz: {
    label: 'Kohtenplatz', category: 'unterkunft', defaultSize: { w: 9, h: 9 }, color: '#8a5fc0',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) }),
        h('line', { x1: -el.w / 2, y1: -el.h / 2, x2: el.w / 2, y2: el.h / 2, stroke: el.color, 'stroke-width': 0.25 }),
        h('line', { x1: el.w / 2, y1: -el.h / 2, x2: -el.w / 2, y2: el.h / 2, stroke: el.color, 'stroke-width': 0.25 }),
      ];
    },
  },
  buehne: {
    label: 'Bühne', category: 'infrastruktur', defaultSize: { w: 10, h: 6 }, color: '#b0532f',
    draw(h, el) {
      const i = Math.min(el.w, el.h) * 0.16;
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el, { 'fill-opacity': 0.45 }) }),
        h('rect', { x: -el.w / 2 + i, y: -el.h / 2 + i, width: el.w - 2 * i, height: el.h - 2 * i, fill: 'none', stroke: el.color, 'stroke-width': 0.25 }),
        h('line', { x1: -el.w / 2, y1: el.h / 2 - i * 0.8, x2: el.w / 2, y2: el.h / 2 - i * 0.8, stroke: el.color, 'stroke-width': 0.2 }),
      ];
    },
  },
  lagerfeuer: {
    label: 'Lagerfeuer', category: 'infrastruktur', defaultSize: { w: 8, h: 8 }, color: '#d2691e',
    draw(h, el) {
      const r = Math.min(el.w, el.h) / 2;
      const logs = [0, 60, 120].map((a) => {
        const rad = (a * Math.PI) / 180;
        const dx = Math.cos(rad) * r * 0.7, dy = Math.sin(rad) * r * 0.7;
        return h('line', { x1: -dx, y1: -dy, x2: dx, y2: dy, stroke: '#7a4a21', 'stroke-width': 0.35, 'stroke-linecap': 'round' });
      });
      return [
        h('circle', { cx: 0, cy: 0, r, ...shape(el, { 'fill-opacity': 0.15, 'stroke-dasharray': '1.4 0.9' }) }),
        ...logs,
        h('polygon', { points: `0,${-r * 0.45} ${r * 0.3},${r * 0.25} ${-r * 0.3},${r * 0.25}`, fill: '#e25822', stroke: 'none' }),
      ];
    },
  },
  kueche: {
    label: 'Küche / Kochstelle', category: 'infrastruktur', defaultSize: { w: 7, h: 5 }, color: '#3f8f5f',
    draw(h, el) {
      const r = Math.min(el.w, el.h) * 0.28;
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) }),
        h('circle', { cx: 0, cy: 0, r, fill: '#fff', stroke: el.color, 'stroke-width': 0.3 }),
        h('line', { x1: -r, y1: 0, x2: -r - 1, y2: 0, stroke: el.color, 'stroke-width': 0.3 }),
        h('line', { x1: r, y1: 0, x2: r + 1, y2: 0, stroke: el.color, 'stroke-width': 0.3 }),
        h('path', { d: `M ${-r * 0.4} ${-r - 0.6} q 0.4 -0.8 0 -1.6 M ${r * 0.4} ${-r - 0.6} q -0.4 -0.8 0 -1.6`, fill: 'none', stroke: el.color, 'stroke-width': 0.2 }),
      ];
    },
  },
  sanitaer: {
    label: 'WC / Sanitär', category: 'infrastruktur', defaultSize: { w: 4, h: 4 }, color: '#4aa3c0', defaultLabel: 'WC',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) }),
        labelText(el, 'WC'),
      ];
    },
  },
  sani: {
    label: 'Saniposten', category: 'infrastruktur', defaultSize: { w: 4, h: 4 }, color: '#d64545', defaultLabel: 'Sani',
    draw(h, el) {
      const m = (Math.min(el.w, el.h) / 2) * 0.55;
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, fill: '#fff', stroke: el.color, 'stroke-width': 0.35 }),
        h('rect', { x: -m, y: -m * 0.35, width: 2 * m, height: m * 0.7, fill: el.color, stroke: 'none' }),
        h('rect', { x: -m * 0.35, y: -m, width: m * 0.7, height: 2 * m, fill: el.color, stroke: 'none' }),
      ];
    },
  },
  strom: {
    label: 'Strom / Generator', category: 'infrastruktur', defaultSize: { w: 4, h: 4 }, color: '#c9a227', defaultLabel: 'Strom',
    draw(h, el) {
      const m = Math.min(el.w, el.h);
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) }),
        h('polygon', { points: `${m * 0.12},${-m * 0.42} ${-m * 0.28},${m * 0.06} ${-m * 0.06},${m * 0.06} ${-m * 0.12},${m * 0.42} ${m * 0.28},${-m * 0.06} ${m * 0.06},${-m * 0.06}`, fill: '#f5c518', stroke: '#7a5c00', 'stroke-width': 0.12 }),
      ];
    },
  },
  material: {
    label: 'Materiallager', category: 'infrastruktur', defaultSize: { w: 6, h: 4 }, color: '#8d6e63', defaultLabel: 'Material',
    draw(h, el) {
      const i = Math.min(el.w, el.h) * 0.18;
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) }),
        h('rect', { x: -el.w / 2 + i, y: -el.h / 2 + i, width: el.w - 2 * i, height: el.h - 2 * i, fill: 'none', stroke: el.color, 'stroke-width': 0.25 }),
        h('line', { x1: -el.w / 2 + i, y1: 0, x2: el.w / 2 - i, y2: 0, stroke: el.color, 'stroke-width': 0.25 }),
      ];
    },
  },
  muell: {
    label: 'Müllplatz', category: 'infrastruktur', defaultSize: { w: 4, h: 4 }, color: '#666666', defaultLabel: 'Müll',
    draw(h, el) {
      const m = Math.min(el.w, el.h) / 2;
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, fill: 'none', stroke: el.color, 'stroke-width': 0.2, 'stroke-dasharray': '1 0.7' }),
        h('polygon', { points: `${-m * 0.5},${-m * 0.2} ${m * 0.5},${-m * 0.2} ${m * 0.36},${m * 0.55} ${-m * 0.36},${m * 0.55}`, fill: el.color, 'fill-opacity': 0.5, stroke: el.color, 'stroke-width': 0.15 }),
        h('line', { x1: -m * 0.62, y1: -m * 0.34, x2: m * 0.62, y2: -m * 0.34, stroke: el.color, 'stroke-width': 0.22 }),
        h('line', { x1: -m * 0.12, y1: -m * 0.1, x2: -m * 0.12, y2: m * 0.45, stroke: '#fff', 'stroke-width': 0.14 }),
        h('line', { x1: m * 0.12, y1: -m * 0.1, x2: m * 0.12, y2: m * 0.45, stroke: '#fff', 'stroke-width': 0.14 }),
      ];
    },
  },
  fahnenmast: {
    label: 'Fahnenmast', category: 'infrastruktur', defaultSize: { w: 5, h: 7 }, color: '#555555', defaultLabel: 'Fahne',
    draw(h, el) {
      const flagW = Math.min(el.w * 0.7, 4);
      return [
        h('line', { x1: 0, y1: el.h / 2, x2: 0, y2: -el.h / 2, stroke: el.color, 'stroke-width': 0.28, 'stroke-linecap': 'round' }),
        h('polygon', { points: `0,${-el.h / 2} ${flagW},${-el.h / 2 + el.h * 0.16} 0,${-el.h / 2 + el.h * 0.32}`, fill: '#d64545', stroke: el.color, 'stroke-width': 0.12 }),
        h('circle', { cx: 0, cy: el.h / 2, r: 0.5, fill: el.color, stroke: 'none' }),
      ];
    },
  },
  eingang: {
    label: 'Eingang / Tor', category: 'infrastruktur', defaultSize: { w: 8, h: 4 }, color: '#2f7d4f', defaultLabel: 'Eingang',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: 0.7, height: el.h, fill: el.color, stroke: 'none' }),
        h('rect', { x: el.w / 2 - 0.7, y: -el.h / 2, width: 0.7, height: el.h, fill: el.color, stroke: 'none' }),
        h('line', { x1: 0, y1: el.h / 2, x2: 0, y2: -el.h / 2 + 0.8, stroke: el.color, 'stroke-width': 0.3 }),
        h('polygon', { points: `0,${-el.h / 2} ${-0.9},${-el.h / 2 + 1.6} ${0.9},${-el.h / 2 + 1.6}`, fill: el.color, stroke: 'none' }),
      ];
    },
  },
  parkplatz: {
    label: 'Parkplatz', category: 'infrastruktur', defaultSize: { w: 8, h: 10 }, color: '#607d8b', defaultLabel: 'P',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el, { 'fill-opacity': 0.2 }) }),
        h('text', { x: 0, y: 0, 'text-anchor': 'middle', 'dominant-baseline': 'central', 'font-size': Math.min(el.w, el.h) * 0.6, 'font-weight': 'bold', 'font-family': 'sans-serif', fill: el.color, stroke: 'none' }, ['P']),
      ];
    },
  },
  weg: {
    label: 'Weg / Pfad', category: 'gelaende', defaultSize: { w: 20, h: 2.5 }, color: '#a1887f',
    draw(h, el) {
      return [h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, fill: el.color, 'fill-opacity': 0.45, stroke: el.color, 'stroke-width': 0.18, 'stroke-dasharray': '1.6 1' })];
    },
  },
  see: {
    label: 'See / Gewässer', category: 'gelaende', defaultSize: { w: 24, h: 14 }, color: '#4aa3c0',
    draw(h, el) {
      const wave = (y) => h('path', { d: `M ${-el.w / 2 + 2} ${y} q ${el.w / 16} ${-1.1} ${el.w / 8} 0 t ${el.w / 8} 0 t ${el.w / 8} 0 t ${el.w / 8} 0 t ${el.w / 8} 0`, fill: 'none', stroke: '#fff', 'stroke-width': 0.35, 'stroke-opacity': 0.8 });
      return [
        h('ellipse', { cx: 0, cy: 0, rx: el.w / 2, ry: el.h / 2, fill: el.color, 'fill-opacity': 0.45, stroke: el.color, 'stroke-width': 0.3 }),
        wave(-el.h * 0.18),
        wave(el.h * 0.18),
      ];
    },
  },
  wald: {
    label: 'Wald / Bäume', category: 'gelaende', defaultSize: { w: 16, h: 12 }, color: '#2e7d32',
    draw(h, el) {
      const tree = (x, y, s) => [
        h('polygon', { points: `${x},${y - s} ${x - s * 0.75},${y + s * 0.55} ${x + s * 0.75},${y + s * 0.55}`, fill: el.color, 'fill-opacity': 0.75, stroke: el.color, 'stroke-width': 0.15 }),
        h('line', { x1: x, y1: y + s * 0.55, x2: x, y2: y + s, stroke: '#5d4037', 'stroke-width': 0.22 }),
      ];
      const s = Math.min(el.w, el.h) * 0.3;
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, fill: el.color, 'fill-opacity': 0.08, stroke: el.color, 'stroke-width': 0.2, 'stroke-dasharray': '1.2 0.9' }),
        ...tree(-el.w * 0.22, -el.h * 0.05, s),
        ...tree(el.w * 0.22, -el.h * 0.05, s),
        ...tree(0, el.h * 0.22, s),
      ];
    },
  },
  wiese: {
    label: 'Wiese / Spielfeld', category: 'gelaende', defaultSize: { w: 30, h: 20 }, color: '#7cb342',
    draw(h, el) {
      const kids = [h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, fill: el.color, 'fill-opacity': 0.18, stroke: el.color, 'stroke-width': 0.25 })];
      for (let i = 0; i < 5; i++) {
        const x = -el.w / 2 + ((i + 0.5) * el.w) / 5;
        const y = -el.h / 2 + el.h * (0.25 + (0.5 * ((i * 37) % 10)) / 10);
        kids.push(h('path', { d: `M ${x} ${y} l -0.5 -1.2 M ${x} ${y} l 0 -1.4 M ${x} ${y} l 0.5 -1.2`, stroke: el.color, 'stroke-width': 0.18, fill: 'none' }));
      }
      return kids;
    },
  },
  absperrung: {
    label: 'Absperrung', category: 'markierung', defaultSize: { w: 10, h: 10 }, color: '#d64545',
    draw(h, el) {
      return [h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, fill: 'none', stroke: el.color, 'stroke-width': 0.3, 'stroke-dasharray': '2 1.2' })];
    },
  },
  feld: {
    label: 'Rechteck', category: 'markierung', defaultSize: { w: 12, h: 8 }, color: '#90a4ae',
    draw(h, el) {
      return [h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) })];
    },
  },
  kreis: {
    label: 'Kreis', category: 'markierung', defaultSize: { w: 8, h: 8 }, color: '#90a4ae',
    draw(h, el) {
      return [h('circle', { cx: 0, cy: 0, r: Math.min(el.w, el.h) / 2, ...shape(el) })];
    },
  },
  pfeil: {
    label: 'Pfeil', category: 'markierung', defaultSize: { w: 12, h: 1.5 }, color: '#d64545',
    draw(h, el) {
      return [
        h('line', { x1: -el.w / 2, y1: 0, x2: el.w / 2 - 1.4, y2: 0, stroke: el.color, 'stroke-width': 0.45, 'stroke-linecap': 'round' }),
        h('polygon', { points: `${el.w / 2},0 ${el.w / 2 - 1.6},${-0.9} ${el.w / 2 - 1.6},${0.9}`, fill: el.color, stroke: 'none' }),
      ];
    },
  },
  text: {
    label: 'Text', category: 'markierung', defaultSize: { w: 14, h: 2.5 }, color: '#222222',
    draw() { return []; },
  },
};

export function isJurteType(type) {
  return Boolean(SYMBOLS[type] && SYMBOLS[type].jurteCorners);
}

export function jurteCorners(type) {
  return SYMBOLS[type] && SYMBOLS[type].jurteCorners ? SYMBOLS[type].jurteCorners : 0;
}
