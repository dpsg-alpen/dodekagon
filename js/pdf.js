import { h } from './spec.js';
import { renderElement, dimsSpec } from './render.js';
import { jurteConnections, isPlaneType } from './model.js';
import { isJurteType } from './symbols.js';
import { APP_VERSION } from './version.js';

const MM = 2.83465;
const SCALES = [10, 20, 25, 50, 100, 200, 250, 500, 1000, 2000];

function hexRgb(hex) {
  const m = /^#([0-9a-f]{6})$/i.exec(hex || '');
  if (!m) return [0.2, 0.2, 0.2];
  const v = parseInt(m[1], 16);
  return [((v >> 16) & 255) / 255, ((v >> 8) & 255) / 255, (v & 255) / 255];
}

const WINANSI = { ä: 0xe4, ö: 0xf6, ü: 0xfc, Ä: 0xc4, Ö: 0xd6, Ü: 0xdc, ß: 0xdf, '°': 0xb0, '×': 0xd7, '²': 0xb2, '·': 0xb7, '–': 0x96, '—': 0x97, '„': 0x84, '“': 0x93, '≈': 0xbb, 'Δ': 0x44, 'Ø': 0xd8, '…': 0x85 };

function pdfStr(s) {
  let out = '';
  for (const ch of String(s)) {
    const c = ch.codePointAt(0);
    if (ch === '(' || ch === ')' || ch === '\\') out += '\\' + ch;
    else if (c < 128) out += ch;
    else if (WINANSI[ch] !== undefined) out += String.fromCharCode(WINANSI[ch]);
    else out += '?';
  }
  return out;
}

function parseTransform(m, t) {
  const re = /(translate|scale|rotate)\(([^)]*)\)/g;
  let match;
  while ((match = re.exec(t))) {
    const args = match[2].trim().split(/[\s,]+/).map(Number);
    if (match[1] === 'translate') {
      m = mul(m, [1, 0, 0, 1, args[0] || 0, args[1] || 0]);
    } else if (match[1] === 'scale') {
      m = mul(m, [args[0] || 1, 0, 0, args[1] !== undefined ? args[1] : args[0] || 1, 0, 0]);
    } else if (match[1] === 'rotate') {
      const a = (args[0] * Math.PI) / 180;
      m = mul(m, [Math.cos(a), Math.sin(a), -Math.sin(a), Math.cos(a), 0, 0]);
    }
  }
  return m;
}

function mul(m1, m2) {
  return [
    m1[0] * m2[0] + m1[2] * m2[1],
    m1[1] * m2[0] + m1[3] * m2[1],
    m1[0] * m2[2] + m1[2] * m2[3],
    m1[1] * m2[2] + m1[3] * m2[3],
    m1[0] * m2[4] + m1[2] * m2[5] + m1[4],
    m1[1] * m2[4] + m1[3] * m2[5] + m1[5],
  ];
}

function specToOps(node, ctx) {
  const ops = ctx.ops;
  const attrs = node.attrs || {};
  let m = ctx.m;
  if (attrs.transform) m = parseTransform(m, attrs.transform);
  const prevM = ctx.m;
  ctx.m = m;
  const xf = (x, y) => [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
  const scaleOf = () => Math.sqrt(Math.abs(m[0] * m[3] - m[1] * m[2])) || 1;
  const col = (hex, op) => {
    const [r, g, b] = hexRgb(hex);
    ops.push(`${r.toFixed(3)} ${g.toFixed(3)} ${b.toFixed(3)} ${op}`);
  };
  const alpha = Number(attrs['fill-opacity'] !== undefined ? attrs['fill-opacity'] : attrs['stroke-opacity']);
  if (Number.isFinite(alpha) && alpha < 1) {
    const key = alpha.toFixed(2);
    if (!ctx.gs[key]) {
      ctx.gs[key] = `GS${Object.keys(ctx.gs).length + 1}`;
      ctx.gsDefs.push(`<< /Type /ExtGState /ca ${key} /CA ${key} >>`);
    }
    ops.push(`/${ctx.gs[key]} gs`);
  }
  const lw = (attrs['stroke-width'] || 1) * scaleOf();
  const num = (v) => Number(v).toFixed(2);

  function path(points, close) {
    const pts = points.map(([x, y]) => xf(x, y));
    ops.push(`${num(pts[0][0])} ${num(ctx.pageH - pts[0][1])} m`);
    for (let i = 1; i < pts.length; i++) ops.push(`${num(pts[i][0])} ${num(ctx.pageH - pts[i][1])} l`);
    if (close) ops.push('h');
  }
  function paint(node2) {
    const a = node2.attrs || {};
    if (a.fill && a.fill !== 'none') {
      col(a.fill, 'rg');
      ops.push('f');
    }
    if (a.stroke && a.stroke !== 'none') {
      col(a.stroke, 'RG');
      ops.push(`${num((a['stroke-width'] || 1) * scaleOf())} w`);
      if (a['stroke-dasharray'] && a['stroke-dasharray'] !== 'none') ops.push('[3 2] 0 d');
      ops.push('S');
      if (a['stroke-dasharray'] && a['stroke-dasharray'] !== 'none') ops.push('[] 0 d');
    }
  }

  switch (node.tag) {
    case 'g':
      for (const c of node.children || []) specToOps(typeof c === 'string' ? { tag: '#text', text: c } : c, ctx);
      break;
    case 'rect': {
      const x = Number(attrs.x || 0);
      const y = Number(attrs.y || 0);
      const w = Number(attrs.width || 0);
      const ht = Number(attrs.height || 0);
      path([[x, y], [x + w, y], [x + w, y + ht], [x, y + ht]], true);
      paint({ attrs });
      break;
    }
    case 'line': {
      const p = [xf(Number(attrs.x1 || 0), Number(attrs.y1 || 0)), xf(Number(attrs.x2 || 0), Number(attrs.y2 || 0))];
      ops.push(`${num(p[0][0])} ${num(ctx.pageH - p[0][1])} m`);
      ops.push(`${num(p[1][0])} ${num(ctx.pageH - p[1][1])} l`);
      col(attrs.stroke || '#000', 'RG');
      ops.push(`${num(lw)} w`);
      ops.push('S');
      break;
    }
    case 'polygon': {
      const pts = String(attrs.points || '').trim().split(/\s+/).map((s) => s.split(',').map(Number));
      path(pts, true);
      paint({ attrs });
      break;
    }
    case 'circle': {
      const cx = Number(attrs.cx || 0);
      const cy = Number(attrs.cy || 0);
      const r = Number(attrs.r || 0);
      const pts = [];
      for (let i = 0; i < 16; i++) {
        const a = (i / 16) * 2 * Math.PI;
        pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
      }
      path(pts, true);
      paint({ attrs });
      break;
    }
    case 'path': {
      const d = String(attrs.d || '');
      const pts = [];
      const re = /([MLHZ])\s*([-\d.,\s]*)/g;
      let match;
      while ((match = re.exec(d))) {
        if (match[1] === 'H' || match[1] === 'Z') continue;
        const nums = match[2].trim().split(/[\s,]+/).filter(Boolean).map(Number);
        for (let i = 0; i + 1 < nums.length; i += 2) pts.push([nums[i], nums[i + 1]]);
      }
      if (pts.length) path(pts, /Z/i.test(d));
      paint({ attrs });
      break;
    }
    case 'text': {
      const x = Number(attrs.x || 0);
      const y = Number(attrs.y || 0);
      const size = (Number(attrs['font-size'] || 10)) * scaleOf();
      const [tx, ty] = xf(x, y);
      const str = pdfStr((node.children || []).join(''));
      const anchor = attrs['text-anchor'] || 'start';
      const wEst = str.length * size * 0.5;
      const dx = anchor === 'middle' ? -wEst / 2 : anchor === 'end' ? -wEst : 0;
      const dy = attrs['dominant-baseline'] === 'central' ? size * 0.35 : 0;
      col(attrs.fill || '#000', 'rg');
      const bold = /bold/i.test(attrs['font-weight'] || '');
      ops.push(`BT /${bold ? 'F2' : 'F1'} ${num(size)} Tf 1 0 0 1 ${num(tx + dx)} ${num(ctx.pageH - ty - dy)} Tm (${str}) Tj ET`);
      break;
    }
    default:
      for (const c of node.children || []) specToOps(typeof c === 'string' ? { tag: '#text', text: c } : c, ctx);
  }
  ctx.m = prevM;
}

function buildPdf(pageW, pageH, ops, gsDefs, meta) {
  const enc = new TextEncoder();
  const objects = [];
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>';
  objects[2] = '<< /Type /Pages /Kids [3 0 R] /Count 1 >>';
  objects[3] = `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /Font << /F1 4 0 R /F2 5 0 R >>${gsDefs.length ? ` /ExtGState << ${gsDefs.map((d, i) => `/GS${i + 1} ${7 + i} 0 R`).join(' ')} >>` : ''} >> /Contents 6 0 R >>`;
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>';
  objects[5] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>';
  const stream = ops.join('\n');
  objects[6] = `<< /Length ${enc.encode(stream).length} >>\nstream\n${stream}\nendstream`;
  gsDefs.forEach((d, i) => { objects[7 + i] = d; });
  objects[7 + gsDefs.length] = `<< /Title (${pdfStr(meta.title || '')}) /Author (${pdfStr(meta.author || '')}) /Creator (Dodekagon v${APP_VERSION}) /Producer (Dodekagon v${APP_VERSION}) >>`;

  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  for (let i = 1; i < objects.length; i++) {
    offsets[i] = enc.encode(pdf).length;
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`;
  }
  const xrefPos = enc.encode(pdf).length;
  const count = objects.length;
  pdf += `xref\n0 ${count}\n0000000000 65535 f \n`;
  for (let i = 1; i < count; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`;
  }
  pdf += `trailer\n<< /Size ${count} /Root 1 0 R /Info ${7 + gsDefs.length} 0 R >>\nstartxref\n${xrefPos}\n%%EOF`;
  return enc.encode(pdf);
}

function titleBlockNodes(plan, PW, PH, scaleText) {
  const mm = MM;
  const bw = 180 * mm;
  const bh = 40 * mm;
  const x1 = PW - 10 * mm;
  const y1 = PH - 10 * mm;
  const x0 = x1 - bw;
  const y0 = y1 - bh;
  const kids = [];
  kids.push(h('rect', { x: x0, y: y0, width: bw, height: bh, fill: 'none', stroke: '#000', 'stroke-width': 1.2 }));
  const rows = [bh * 0.4, bh * 0.75];
  for (const ry of rows) kids.push(h('line', { x1: x0, y1: y0 + ry, x2: x1, y2: y0 + ry, stroke: '#000', 'stroke-width': 0.6 }));
  const colX = [x0 + bw * 0.55, x0 + bw * 0.75, x0 + bw * 0.9];
  for (const cx of colX) kids.push(h('line', { x1: cx, y1: y0 + rows[0], x2: cx, y2: y1, stroke: '#000', 'stroke-width': 0.6 }));
  const label = (x, y, s) => h('text', { x, y, 'font-size': 5.5, 'font-family': 'sans-serif', fill: '#333' }, [s]);
  const value = (x, y, s, bold) => h('text', { x, y, 'font-size': 8, 'font-weight': bold ? 'bold' : 'normal', 'font-family': 'sans-serif', fill: '#000' }, [s]);
  const today = new Date().toISOString().slice(0, 10);
  kids.push(label(x0 + 4, y0 + 8, 'TITEL'));
  kids.push(value(x0 + 4, y0 + 15, `${plan.meta.title || plan.name}`.slice(0, 60), true));
  kids.push(label(x0 + 4, y0 + rows[0] + 8, 'VERBAND / FIRMA'));
  kids.push(value(x0 + 4, y0 + rows[0] + 15, (plan.meta.author || 'Stamm Alpen').slice(0, 40)));
  kids.push(label(x0 + 4, y0 + rows[1] + 8, 'DATEI'));
  kids.push(value(x0 + 4, y0 + rows[1] + 15, `${(plan.name || 'konstruktion').slice(0, 30)}.pdf`));
  kids.push(label(colX[0] + 4, y0 + rows[0] + 8, 'MASSSTAB'));
  kids.push(value(colX[0] + 4, y0 + rows[0] + 15, scaleText, true));
  kids.push(label(colX[0] + 4, y0 + rows[1] + 8, 'DATUM'));
  kids.push(value(colX[0] + 4, y0 + rows[1] + 15, plan.meta.date || today));
  kids.push(label(colX[1] + 4, y0 + rows[0] + 8, 'GEZEICHNET'));
  kids.push(value(colX[1] + 4, y0 + rows[0] + 15, (plan.meta.author || '—').slice(0, 20)));
  kids.push(label(colX[1] + 4, y0 + rows[1] + 8, 'BLATT'));
  kids.push(value(colX[1] + 4, y0 + rows[1] + 15, '1 / 1'));
  kids.push(label(colX[2] + 4, y0 + rows[0] + 8, 'WERKZEUG'));
  kids.push(value(colX[2] + 4, y0 + rows[0] + 15, `DODEKAGON v${APP_VERSION}`.slice(0, 24), true));
  kids.push(label(colX[2] + 4, y0 + rows[1] + 8, 'FORMAT'));
  kids.push(value(colX[2] + 4, y0 + rows[1] + 15, PW > PH ? 'A4 quer' : 'A4 hoch'));
  return kids;
}

export function buildPlanPdf(plan, opts = {}) {
  const landscape = plan.width / plan.height > 1.2;
  const PW = landscape ? 842 : 595;
  const PH = landscape ? 595 : 842;
  const mm = MM;
  const x0 = 20 * mm;
  const y0 = 10 * mm;
  const x1 = PW - 10 * mm;
  const y1 = PH - 10 * mm;
  const tbH = 40 * mm;
  const contentBottom = y1 - tbH - 5 * mm;
  const cw = x1 - x0;
  const ch = contentBottom - y0;

  const sNeed = Math.min(cw / plan.width, ch / plan.height);
  const xNeed = 2834.65 / sNeed;
  const scale = SCALES.find((s) => s >= xNeed) || 2000;
  const s = 2834.65 / scale;
  const ox = x0 + (cw - plan.width * s) / 2;
  const oy = y0 + (ch - plan.height * s) / 2;
  const scaleText = `1:${scale}`;

  const nodes = [];
  nodes.push(h('rect', { x: x0, y: y0, width: cw, height: y1 - y0, fill: 'none', stroke: '#000', 'stroke-width': 1.4 }));
  for (const [mx, my, dx, dy] of [[(x0 + x1) / 2, y0, 0, 5], [(x0 + x1) / 2, y1, 0, -5], [x0, (y0 + y1) / 2, 5, 0], [x1, (y0 + y1) / 2, -5, 0]]) {
    nodes.push(h('line', { x1: mx, y1: my, x2: mx + dx * mm * 0.2, y2: my + dy * mm * 0.2, stroke: '#000', 'stroke-width': 0.8 }));
  }

  const view = { scale: s, zoom: 1, tx: 0, ty: 0, textPx: 8 };
  const world = [];
  world.push(h('rect', { x: 0, y: 0, width: plan.width, height: plan.height, fill: 'none', stroke: '#000', 'stroke-width': 1.4 }));
  if (plan.showGrid !== false && plan.gridSize > 0) {
    for (let gx = plan.gridSize; gx < plan.width; gx += plan.gridSize) {
      world.push(h('line', { x1: gx, y1: 0, x2: gx, y2: plan.height, stroke: '#c9c9c9', 'stroke-width': 0.5 }));
    }
    for (let gy = plan.gridSize; gy < plan.height; gy += plan.gridSize) {
      world.push(h('line', { x1: 0, y1: gy, x2: plan.width, y2: gy, stroke: '#c9c9c9', 'stroke-width': 0.5 }));
    }
  }
  const layers = opts.layers || plan.layers || {};
  if (layers.connections !== false) {
    for (const c of jurteConnections(plan)) {
      world.push(h('line', { x1: c.x1, y1: c.y1, x2: c.x2, y2: c.y2, stroke: c.kind === 'edge' ? '#6b4fa0' : '#999999', 'stroke-width': c.kind === 'edge' ? 1.2 : 0.7, 'stroke-dasharray': c.kind === 'corner' ? '4 3' : 'none' }));
    }
  }
  const planes = layers.planes === false ? [] : plan.elements.filter((e) => isPlaneType(e.type));
  const others = plan.elements.filter((e) => !isPlaneType(e.type));
  for (const el of [...planes, ...others]) world.push(renderElement(el, plan, s, view, { layers }));
  if (layers.dims !== false && opts.selectionId) {
    const sel = plan.elements.find((e) => e.id === opts.selectionId);
    if (sel && isJurteType(sel.type)) world.push(h('g', { 'pointer-events': 'none' }, dimsSpec(sel, s)));
  }
  nodes.push(h('g', { transform: `translate(${ox} ${oy}) scale(${s})` }, world));

  nodes.push(...titleBlockNodes(plan, PW, PH, scaleText));
  nodes.push(h('text', { x: x0 + 4, y: y0 + 10, 'font-size': 9, 'font-weight': 'bold', 'font-family': 'sans-serif', fill: '#000' }, [`DODEKAGON – ${plan.meta.event || plan.meta.title || plan.name}`]));

  const ctx = { ops: [], m: [1, 0, 0, 1, 0, 0], pageH: PH, gs: {}, gsDefs: [] };
  specToOps(h('g', {}, nodes), ctx);
  return buildPdf(PW, PH, ctx.ops, ctx.gsDefs, { title: plan.meta.title || plan.name, author: plan.meta.author });
}
