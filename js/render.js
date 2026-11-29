import { h } from './spec.js';
import { SYMBOLS, isJurteType } from './symbols.js';
import { jurteConnections, isPlaneType, planeGeometry } from './model.js';

export { h };
export const SVGNS = 'http://www.w3.org/2000/svg';
const XLINKNS = 'http://www.w3.org/1999/xlink';

export function hSvg(node) {
  const el = document.createElementNS(SVGNS, node.tag);
  for (const [k, v] of Object.entries(node.attrs || {})) {
    if (k === 'xlink:href') el.setAttributeNS(XLINKNS, 'xlink:href', String(v));
    else el.setAttribute(k, String(v));
  }
  for (const c of node.children || []) {
    el.appendChild(typeof c === 'string' ? document.createTextNode(c) : hSvg(c));
  }
  return el;
}

export function renderInto(svg, plan, view, W, H) {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren();
  const k = view.scale * view.zoom;
  const world = hSvg(h('g', { id: 'world', transform: `translate(${view.tx} ${view.ty}) scale(${k})` }));
  world.appendChild(renderPlanArea(plan));
  const conns = jurteConnections(plan);
  if (conns.length) {
    world.appendChild(hSvg(h('g', { id: 'connections', 'pointer-events': 'none' }, conns.map((c) => h('line', {
      x1: c.x1, y1: c.y1, x2: c.x2, y2: c.y2,
      stroke: c.kind === 'edge' ? '#6b4fa0' : '#999',
      'stroke-width': c.kind === 'edge' ? 0.5 : 0.25,
      'stroke-dasharray': c.kind === 'corner' ? '1 0.8' : 'none',
      'stroke-linecap': 'round',
      'stroke-opacity': 0.8,
    })))));
  }
  const planes = plan.elements.filter((e) => isPlaneType(e.type));
  const others = plan.elements.filter((e) => !isPlaneType(e.type));
  for (const el of [...planes, ...others]) world.appendChild(renderElement(el, plan, k, view));
  svg.appendChild(world);
  svg.appendChild(renderOverlays(plan, W, H, k, view));
}

export function renderApp(svg, plan, view) {
  renderInto(svg, plan, view, svg.clientWidth || 900, svg.clientHeight || 600);
}

function renderPlanArea(plan) {
  const kids = [
    h('rect', {
      x: 0, y: 0, width: plan.width, height: plan.height,
      fill: '#f8f6f0',
      stroke: '#8a8a8a', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'data-bg': '1',
    }),
  ];
  if (plan.showGrid && plan.gridSize > 0) {
    for (let x = plan.gridSize; x < plan.width; x += plan.gridSize) {
      kids.push(h('line', { x1: x, y1: 0, x2: x, y2: plan.height, stroke: '#d8d4c8', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }));
    }
    for (let y = plan.gridSize; y < plan.height; y += plan.gridSize) {
      kids.push(h('line', { x1: 0, y1: y, x2: plan.width, y2: y, stroke: '#d8d4c8', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }));
    }
  }
  return hSvg(h('g', { id: 'plan-area' }, kids));
}

function renderElement(el, plan, k, view) {
  if (isPlaneType(el.type)) {
    const parent = el.jurteId ? plan.elements.find((j) => j.id === el.jurteId && isJurteType(j.type)) : null;
    if (!parent) return hSvg(h('g', { class: 'element plane-orphan', 'data-el-id': el.id }));
    const pts = planeGeometry(el, parent);
    const g = h('g', { class: 'element', 'data-el-id': el.id });
    g.children.push(h('polygon', {
      points: pts.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' '),
      fill: el.color, 'fill-opacity': 0.4, stroke: el.color, 'stroke-width': 0.25,
    }));
    if (el.label) {
      const cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      const cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      const tp = view.textPx || 14;
      g.children.push(h('text', {
        class: 'el-label', 'pointer-events': 'none',
        transform: `translate(${cx} ${cy}) scale(${1 / k})`,
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-size': tp * 0.9, 'font-family': 'sans-serif', fill: '#3a3128',
      }, [el.label]));
    }
    return hSvg(g);
  }
  const sym = SYMBOLS[el.type];
  const outer = h('g', { class: 'element', 'data-el-id': el.id, transform: `translate(${el.x} ${el.y})` });
  if (sym) {
    outer.children.push(h('g', { transform: `rotate(${el.rotation || 0})` }, sym.draw(h, el)));
  }
  if (el.label) {
    const tp = view.textPx || 14;
    const centered = el.type === 'text';
    outer.children.push(h('text', {
      class: 'el-label', 'pointer-events': 'none',
      transform: `translate(0 ${centered ? 0 : el.h / 2 + 1.1}) scale(${1 / k})`,
      'text-anchor': 'middle',
      'dominant-baseline': centered ? 'central' : 'hanging',
      'font-size': centered ? tp * 1.25 : tp,
      'font-family': 'sans-serif',
      fill: '#1f2937',
    }, [el.label]));
  }
  return hSvg(outer);
}

function compassNode(cx, cy, tp) {
  return h('g', { class: 'compass' }, [
    h('circle', { cx, cy, r: 22, fill: '#ffffff', 'fill-opacity': 0.85, stroke: '#666', 'stroke-width': 1 }),
    h('polygon', { points: `${cx},${cy - 16} ${cx - 7},${cy + 10} ${cx},${cy + 4} ${cx + 7},${cy + 10}`, fill: '#d64545' }),
    h('text', { x: cx, y: cy - 27, 'text-anchor': 'middle', 'font-size': tp * 0.95, 'font-weight': 'bold', 'font-family': 'sans-serif', fill: '#333' }, ['N']),
  ]);
}

function scaleBarNode(x, y, k, tp) {
  const candidates = [5, 10, 20, 25, 50, 100, 200, 500, 1000];
  let m = candidates[0];
  for (const c of candidates) if (c * k <= 220) m = c;
  const px = m * k;
  const segments = m >= 50 ? 4 : 2;
  const seg = px / segments;
  const kids = [];
  for (let i = 0; i < segments; i++) {
    kids.push(h('rect', { x: x + i * seg, y, width: seg, height: 7, fill: i % 2 ? '#fff' : '#111', stroke: '#111', 'stroke-width': 1 }));
  }
  kids.push(h('text', { x, y: y + 7 + tp * 0.9, 'font-size': tp * 0.8, 'font-family': 'sans-serif', fill: '#111' }, ['0']));
  kids.push(h('text', { x: x + px, y: y + 7 + tp * 0.9, 'text-anchor': 'end', 'font-size': tp * 0.8, 'font-family': 'sans-serif', fill: '#111' }, [`${m} m`]));
  return h('g', { class: 'scalebar' }, kids);
}

function legendNode(plan, W, tp) {
  const order = Object.keys(SYMBOLS);
  const types = order.filter((t) => plan.elements.some((e) => e.type === t));
  if (!types.length) return null;
  const rowH = tp + 8;
  const title = 'Legende';
  let width = title.length * tp * 0.62 + 20;
  for (const t of types) width = Math.max(width, SYMBOLS[t].label.length * tp * 0.62 + 52);
  const height = rowH * (types.length + 1) + 12;
  const gx = W - width - 14;
  const gy = 14;
  const kids = [h('rect', { x: gx, y: gy, width, height, rx: 6, fill: '#ffffff', 'fill-opacity': 0.88, stroke: '#c8c4b8', 'stroke-width': 1 })];
  kids.push(h('text', { x: gx + 10, y: gy + 10 + tp * 0.8, 'font-size': tp, 'font-weight': 'bold', 'font-family': 'sans-serif', fill: '#333' }, [title]));
  types.forEach((t, i) => {
    const sym = SYMBOLS[t];
    const y = gy + 14 + rowH * (i + 1);
    const s = 24 / Math.max(sym.defaultSize.w, sym.defaultSize.h, 1);
    kids.push(h('g', { transform: `translate(${gx + 22} ${y + rowH / 2}) scale(${s})` }, sym.draw(h, { w: sym.defaultSize.w, h: sym.defaultSize.h, color: sym.color, label: '' })));
    kids.push(h('text', { x: gx + 40, y: y + rowH / 2 + tp * 0.35, 'font-size': tp * 0.92, 'font-family': 'sans-serif', fill: '#222' }, [sym.label]));
  });
  return h('g', { class: 'legend' }, kids);
}

function titleNode(plan, W, H, tp) {
  const meta = plan.meta || {};
  const lines = [meta.title || plan.name, meta.event, [meta.date, meta.author].filter(Boolean).join(' · ')].filter(Boolean);
  if (!lines.length) return null;
  const width = Math.max(...lines.map((l) => l.length)) * tp * 0.6 + 24;
  const height = lines.length * (tp + 6) + 12;
  const gx = W - width - 14;
  const gy = H - height - 14;
  const kids = [h('rect', { x: gx, y: gy, width, height, rx: 6, fill: '#ffffff', 'fill-opacity': 0.88, stroke: '#c8c4b8', 'stroke-width': 1 })];
  lines.forEach((l, i) => {
    kids.push(h('text', {
      x: gx + 12, y: gy + 12 + tp * 0.85 + i * (tp + 6),
      'font-size': i === 0 ? tp * 1.05 : tp * 0.9,
      'font-weight': i === 0 ? 'bold' : 'normal',
      'font-family': 'sans-serif', fill: '#222',
    }, [l]));
  });
  return h('g', { class: 'titleblock' }, kids);
}

function renderOverlays(plan, W, H, k, view) {
  const tp = view.textPx || 14;
  const ov = plan.overlays || {};
  const kids = [];
  if (ov.compass) kids.push(compassNode(52, 56, tp));
  if (ov.scaleBar) kids.push(scaleBarNode(26, H - 40, k, tp));
  if (ov.legend) {
    const lg = legendNode(plan, W, tp);
    if (lg) kids.push(lg);
  }
  if (ov.title) {
    const tt = titleNode(plan, W, H, tp);
    if (tt) kids.push(tt);
  }
  return hSvg(h('g', { id: 'overlay', 'pointer-events': 'none' }, kids));
}

export function printView(plan, baseScale = 14) {
  const landscape = plan.width / plan.height > 1.35;
  const W = landscape ? 1123 : 794;
  const H = landscape ? 794 : 1123;
  const m = 30;
  const z = Math.min((W - 2 * m) / (plan.width * baseScale), (H - 2 * m) / (plan.height * baseScale));
  const zoom = Math.min(Math.max(z, 0.05), 20);
  return {
    W,
    H,
    landscape,
    view: {
      scale: baseScale,
      zoom,
      tx: (W - plan.width * baseScale * zoom) / 2,
      ty: (H - plan.height * baseScale * zoom) / 2,
      textPx: 13,
    },
  };
}

export function buildExportSvg(plan, pxPerM = 12) {
  const margin = Math.max(30, pxPerM * 3);
  const W = Math.round(plan.width * pxPerM + margin * 2);
  const H = Math.round(plan.height * pxPerM + margin * 2);
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('xmlns', SVGNS);
  svg.setAttribute('width', W);
  svg.setAttribute('height', H);
  const view = { scale: pxPerM, zoom: 1, tx: margin, ty: margin, textPx: Math.max(11, pxPerM * 1.7) };
  renderInto(svg, plan, view, W, H);
  return svg;
}

export function svgToString(svg) {
  return new XMLSerializer().serializeToString(svg);
}

export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export async function exportPng(svgEl, filename, ratio = 2) {
  const str = svgToString(svgEl);
  const url = URL.createObjectURL(new Blob([str], { type: 'image/svg+xml;charset=utf-8' }));
  try {
    const img = new Image();
    await new Promise((res, rej) => {
      img.onload = res;
      img.onerror = () => rej(new Error('SVG konnte nicht gerendert werden'));
      img.src = url;
    });
    const W = Number(svgEl.getAttribute('width'));
    const H = Number(svgEl.getAttribute('height'));
    const canvas = document.createElement('canvas');
    canvas.width = W * ratio;
    canvas.height = H * ratio;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise((res) => canvas.toBlob(res, 'image/png'));
    if (blob) downloadBlob(blob, filename);
  } finally {
    URL.revokeObjectURL(url);
  }
}
