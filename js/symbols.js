import { h } from './spec.js';

export const CATEGORIES = [
  { id: 'unterkunft', label: 'Jurten (Schwarzzelte)' },
  { id: 'zubehoer', label: 'Seitenplanen' },
  { id: 'markierung', label: 'Markierungen & Text' },
];

function shape(el, extra = {}) {
  return { fill: el.color, 'fill-opacity': 0.3, stroke: el.color, 'stroke-width': 0.35, ...extra };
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
  kohte: jurteSymbol('Kohte (4,1 m)', 4, 4.1, '#4f7a3a'),
  jurte: jurteSymbol('Jurte (6 m)', 12, 6, '#c07f2e'),
  superjurte: jurteSymbol('Superjurte (8 m)', 16, 8, '#b0532f'),
  gigajurte: jurteSymbol('Gigajurte (9 m)', 18, 9, '#8a5fc0'),
  feld: {
    label: 'Rechteck', category: 'markierung', defaultSize: { w: 12, h: 8 }, color: '#90a4ae',
    draw(h, el) {
      return [h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el) })];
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
  seitenplane: {
    label: 'Seitenplane (1 Seite)', category: 'zubehoer', defaultSize: { w: 3, h: 1.5 }, color: '#9e8b6e', defaultLabel: 'Seitenplane',
    draw(h, el) {
      return [h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el, { 'fill-opacity': 0.45 }) })];
    },
  },
  doppelplane: {
    label: 'Doppelplane (2 Seiten)', category: 'zubehoer', defaultSize: { w: 4, h: 3 }, color: '#7a6a53', defaultLabel: 'Doppelplane',
    draw(h, el) {
      const w = el.w / 2;
      const d = el.h / 2;
      return [h('polygon', { points: `${-w},${-d} ${w},${-d} ${w},${d} ${-w / 2},${d} ${-w / 2},${-d / 2} ${-w},${-d / 2}`, ...shape(el, { 'fill-opacity': 0.45 }) })];
    },
  },
  abdeckplane: {
    label: 'Abdeckplane (Rauchloch)', category: 'zubehoer', defaultSize: { w: 1.2, h: 1.2 }, color: '#6b7280', defaultLabel: 'Abdeckplane',
    draw(h, el) {
      return [h('circle', { cx: 0, cy: 0, r: Math.min(el.w, el.h) / 2, ...shape(el, { 'fill-opacity': 0.55 }) })];
    },
  },
  kohtenabdeckplane: {
    label: 'Kohtenabdeckplane 90×90', category: 'zubehoer', defaultSize: { w: 0.9, h: 0.9 }, color: '#6b7280', defaultLabel: 'Kohtenabdeckplane',
    draw(h, el) {
      return [h('circle', { cx: 0, cy: 0, r: Math.min(el.w, el.h) / 2, ...shape(el, { 'fill-opacity': 0.55 }) })];
    },
  },
  fensterplane: {
    label: 'Fensterplane 165×51', category: 'zubehoer', defaultSize: { w: 3, h: 0.9 }, color: '#7fa8c9', defaultLabel: 'Fensterplane',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el, { 'fill-opacity': 0.45 }) }),
        h('rect', { x: -el.w / 4, y: -el.h / 2 + 0.15, width: el.w / 2, height: el.h - 0.3, fill: '#cfe6f5', 'fill-opacity': 0.7, stroke: el.color, 'stroke-width': 0.12 }),
      ];
    },
  },
  doppelfensterplane: {
    label: 'Doppel-Fensterplane 323×51', category: 'zubehoer', defaultSize: { w: 4, h: 0.9 }, color: '#6f9cbd', defaultLabel: 'Doppel-Fensterplane',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el, { 'fill-opacity': 0.45 }) }),
        h('rect', { x: -el.w / 2 + 0.2, y: -el.h / 2 + 0.15, width: el.w / 2 - 0.3, height: el.h - 0.3, fill: '#cfe6f5', 'fill-opacity': 0.7, stroke: el.color, 'stroke-width': 0.12 }),
        h('rect', { x: 0.1, y: -el.h / 2 + 0.15, width: el.w / 2 - 0.3, height: el.h - 0.3, fill: '#cfe6f5', 'fill-opacity': 0.7, stroke: el.color, 'stroke-width': 0.12 }),
      ];
    },
  },
  kirchenfenster: {
    label: 'Kirchenfenster 165×165', category: 'zubehoer', defaultSize: { w: 3, h: 3 }, color: '#a8c97f', defaultLabel: 'Kirchenfenster',
    draw(h, el) {
      return [
        h('rect', { x: -el.w / 2, y: -el.h / 2, width: el.w, height: el.h, ...shape(el, { 'fill-opacity': 0.4 }) }),
        h('path', { d: `M 0 ${-el.h / 2} L ${el.w / 4} ${-el.h / 4} L ${-el.w / 4} ${-el.h / 4} Z`, fill: '#e8f5d0', 'fill-opacity': 0.75, stroke: el.color, 'stroke-width': 0.12 }),
        h('line', { x1: 0, y1: -el.h / 2, x2: 0, y2: el.h / 2, stroke: el.color, 'stroke-width': 0.12 }),
      ];
    },
  },
  dreieck: {
    label: 'Dreieckzeltbahn', category: 'markierung', defaultSize: { w: 3.2, h: 2.8 }, color: '#8d6e63',
    draw(h, el) {
      return [h('polygon', { points: `0,${-el.h / 2} ${el.w / 2},${el.h / 2} ${-el.w / 2},${el.h / 2}`, ...shape(el, { 'fill-opacity': 0.4 }) })];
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

export function jurteSideLength(type, w, h) {
  const n = jurteCorners(type);
  if (!n) return 0;
  return Math.min(w, h) * Math.sin(Math.PI / n);
}

export function jurteArea(type, w, h) {
  const n = jurteCorners(type);
  if (!n) return 0;
  const r = Math.min(w, h) / 2;
  return 0.5 * n * r * r * Math.sin((2 * Math.PI) / n);
}
