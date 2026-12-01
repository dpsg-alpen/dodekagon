import { h, fmt } from './spec.js';
import { SYMBOLS, isJurteType, isOvalType, jurteCorners, cornerCount, jurteSideLength } from './symbols.js';
import { jurteConnections, isPlaneType, planeGeometry, jurteVertex, jurteSpec, jurteHeight, roofSlopeLength, explodedParts, wallHeight, planeSpecOf, planeHeightM, planeSides } from './model.js';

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

export function renderInto(svg, plan, view, W, H, opts = {}) {
  const layers = opts.layers || {};
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren();
  const k = view.scale * view.zoom;
  const world = hSvg(h('g', { id: 'world', transform: `translate(${view.tx} ${view.ty}) scale(${k})` }));
  world.appendChild(renderPlanArea(plan));
  if (layers.connections !== false) {
    const conns = jurteConnections(plan);
    if (conns.length) {
      world.appendChild(hSvg(h('g', { id: 'connections', 'pointer-events': 'none' }, conns.map((c) => h('line', {
        x1: c.x1, y1: c.y1, x2: c.x2, y2: c.y2,
        stroke: c.kind === 'edge' ? '#9d86e0' : '#777777',
        'stroke-width': c.kind === 'edge' ? 0.5 : 0.25,
        'stroke-dasharray': c.kind === 'corner' ? '1 0.8' : 'none',
        'stroke-linecap': 'round',
        'stroke-opacity': 0.8,
      })))));
    }
  }
  const planes = layers.planes === false ? [] : plan.elements.filter((e) => isPlaneType(e.type));
  const others = plan.elements.filter((e) => !isPlaneType(e.type));
  for (const el of [...planes, ...others]) world.appendChild(hSvg(renderElement(el, plan, k, view, opts)));
  const guyJurtas = plan.elements.filter((e) => isJurteType(e.type) && e.abspannung === true);
  if (guyJurtas.length) {
    const kids = [];
    for (const el of guyJurtas) {
      const n = jurteCorners(el.type);
      for (let i = 0; i < n; i++) {
        const v = jurteVertex(el, i);
        const dx = v.x - el.x;
        const dy = v.y - el.y;
        const len = Math.hypot(dx, dy) || 1;
        const ux = dx / len;
        const uy = dy / len;
        kids.push(h('line', { class: 'guyline', x1: v.x, y1: v.y, x2: v.x + ux * 2.2, y2: v.y + uy * 2.2, stroke: '#e0a458', 'stroke-width': 0.12, 'stroke-dasharray': '0.5 0.35' }));
        kids.push(h('circle', { cx: v.x + ux * 2.2, cy: v.y + uy * 2.2, r: 0.14, fill: '#e0a458' }));
      }
    }
    world.appendChild(hSvg(h('g', { id: 'guylines', 'pointer-events': 'none' }, kids)));
  }
  if (layers.dims !== false && opts.selectionId) {
    const sel = plan.elements.find((e) => e.id === opts.selectionId);
    if (sel && isJurteType(sel.type)) {
      world.appendChild(hSvg(h('g', { id: 'dims', 'pointer-events': 'none' }, dimsSpec(sel, k))));
    }
  }
  svg.appendChild(world);
  svg.appendChild(renderOverlays(plan, W, H, k, view));
}

export function renderApp(svg, plan, view, opts = {}) {
  renderInto(svg, plan, view, svg.clientWidth || 900, svg.clientHeight || 600, opts);
}

export function dimsSpec(el, k) {
  const fs = Math.max(12.6 / (k || 14), 1.2);
  if (isOvalType(el.type)) {
    // Oval: nur Laenge x Durchmesser bemaßen
    return [
      ...dimLineH(el.x - el.w / 2, el.y + el.h / 2 + 4, el.x + el.w / 2, `L ${fmt(el.w, 2)} m`, fs, 0.22),
      ...dimLineV(el.x - el.w / 2 - 4, el.y - el.h / 2, el.y + el.h / 2, `Ø ${fmt(el.h, 1)} m`, fs, 0.22),
    ];
  }
  const r = Math.min(el.w, el.h) / 2;
  const n = jurteCorners(el.type);
  const step = 360 / n;
  const nodes = [];
  const dimCol = '#5eb1ff';
  const y = el.y + r + 4;
  nodes.push(h('line', { x1: el.x - r, y1: y, x2: el.x + r, y2: y, stroke: dimCol, 'stroke-width': 0.22 }));
  nodes.push(h('line', { x1: el.x - r, y1: y - 1, x2: el.x - r, y2: y + 1, stroke: dimCol, 'stroke-width': 0.22 }));
  nodes.push(h('line', { x1: el.x + r, y1: y - 1, x2: el.x + r, y2: y + 1, stroke: dimCol, 'stroke-width': 0.22 }));
  nodes.push(h('text', { x: el.x, y: y + 2.6, 'text-anchor': 'middle', 'font-size': fs, 'font-family': 'sans-serif', fill: dimCol }, [`Ø ${fmt(2 * r, 1)} m`]));
  const v0 = jurteVertex(el, 0);
  const v1 = jurteVertex(el, 1);
  const a = ((el.rotation - 90 + 0.5 * step) * Math.PI) / 180;
  const nx = Math.cos(a);
  const ny = Math.sin(a);
  const off = 3;
  const p0 = { x: v0.x + nx * off, y: v0.y + ny * off };
  const p1 = { x: v1.x + nx * off, y: v1.y + ny * off };
  nodes.push(h('line', { x1: p0.x, y1: p0.y, x2: p1.x, y2: p1.y, stroke: dimCol, 'stroke-width': 0.22 }));
  nodes.push(h('text', {
    x: (p0.x + p1.x) / 2 + nx * 2.2, y: (p0.y + p1.y) / 2 + ny * 2.2, 'text-anchor': 'middle',
    'font-size': fs, 'font-family': 'sans-serif', fill: dimCol,
  }, [`Seite ${fmt(jurteSideLength(el.type, el.w, el.h), 2)} m`]));
  return nodes;
}

function dimLineH(x1, y1, x2, label, fs, sw = 0.15) {
  const t = Math.max(fs * 0.45, 3);
  const dy = Math.max(fs * 1.25, 8);
  return [
    h('line', { x1, y1, x2, y2: y1, stroke: '#5eb1ff', 'stroke-width': sw }),
    h('line', { x1, y1: y1 - t, x2: x1, y2: y1 + t, stroke: '#5eb1ff', 'stroke-width': sw }),
    h('line', { x1: x2, y1: y1 - t, x2, y2: y1 + t, stroke: '#5eb1ff', 'stroke-width': sw }),
    h('text', { x: (x1 + x2) / 2, y: y1 + dy, 'text-anchor': 'middle', 'font-size': fs, 'font-family': 'sans-serif', fill: '#5eb1ff' }, [label]),
  ];
}

function dimLineV(x, y1, y2, label, fs, sw = 0.15) {
  const t = Math.max(fs * 0.45, 3);
  const dx = Math.max(fs * 0.8, 6);
  return [
    h('line', { x1: x, y1, x2: x, y2, stroke: '#5eb1ff', 'stroke-width': sw }),
    h('line', { x1: x - t, y1, x2: x + t, y2: y1, stroke: '#5eb1ff', 'stroke-width': sw }),
    h('line', { x1: x - t, y1: y2, x2: x + t, y2, stroke: '#5eb1ff', 'stroke-width': sw }),
    h('text', { x: x - dx, y: (y1 + y2) / 2, 'text-anchor': 'middle', 'font-size': fs, 'font-family': 'sans-serif', fill: '#5eb1ff', transform: `rotate(-90 ${x - dx} ${(y1 + y2) / 2})` }, [label]),
  ];
}

// Sonderansichten (Seitenansicht/Explosion) werden in Pixeln gerechnet (S = px pro Meter),
// damit Geometrie und Text vernuenftige Proportionen haben; das SVG skaliert per
// preserveAspectRatio automatisch auf die verfuegbare Zeichenflaeche.

// Profil einer Jurte in px. cx/groundY = Mittelpunkt auf Bodenlinie.
// hasWall: nur wenn Seitenplanen eingeknoepft sind existiert die Wand (mit Oesen am Saum);
// sonst stehen nur die Eckstangen frei und die Wand ist offen (gestrichelt angedeutet).
function jurteProfile(el, cx, groundY, S, hasWall) {
  const d = Math.min(el.w, el.h);
  const r = (d / 2) * S;
  const spec = jurteSpec(el.type);
  const wallM = wallHeight(el);
  const deltaM = (spec.delta * d) / spec.d;
  const hgtM = jurteHeight(el.type, d);
  const eaveY = groundY - wallM * S;
  const apexY = groundY - hgtM * S;
  const col = el.color;
  const ov = 0.18 * S; // Traufen-Ueberstand ueber die Wand hinaus
  const rauchlochR = ((spec.rauchloch * d) / spec.d / 2) * S;
  const capR = rauchlochR + 9;
  const capH = Math.max(rauchlochR * 0.75, 14);
  const nodes = [];
  if (hasWall) {
    // Seitenplanen eingeknöpft: Wandkante + Ösen/Schnürung am unteren Saum (eine pro Eckstange)
    nodes.push(h('line', { x1: cx - r, y1: groundY, x2: cx - r, y2: eaveY, stroke: col, 'stroke-width': 3 }));
    nodes.push(h('line', { x1: cx + r, y1: groundY, x2: cx + r, y2: eaveY, stroke: col, 'stroke-width': 3 }));
    const n = jurteCorners(el.type);
    for (let i = 0; i < n; i++) {
      const ex = cx - r + (2 * r * (i + 0.5)) / n;
      nodes.push(h('circle', { cx: ex, cy: groundY - 5, r: 2.2, fill: '#c8ccd4' }));
    }
  } else {
    // keine Seitenplanen: Eckstangen stehen frei, Wand offen (nur angedeutet)
    nodes.push(h('line', { x1: cx - r, y1: groundY, x2: cx - r, y2: eaveY, stroke: '#9aa0aa', 'stroke-width': 2.5 }));
    nodes.push(h('line', { x1: cx + r, y1: groundY, x2: cx + r, y2: eaveY, stroke: '#9aa0aa', 'stroke-width': 2.5 }));
    nodes.push(h('line', { x1: cx - r, y1: (groundY + eaveY) / 2, x2: cx + r, y2: (groundY + eaveY) / 2, stroke: '#5a5e66', 'stroke-width': 1.2, 'stroke-dasharray': '5 5', 'pointer-events': 'none' }));
  }
  // Dach bis etwas ueber die Traufe hinaus, dann Saum (hem) der Dachplane
  nodes.push(h('line', { x1: cx - r - ov, y1: eaveY, x2: cx, y2: apexY, stroke: col, 'stroke-width': 3 }));
  nodes.push(h('line', { x1: cx + r + ov, y1: eaveY, x2: cx, y2: apexY, stroke: col, 'stroke-width': 3 }));
  nodes.push(h('line', { x1: cx - r - ov, y1: eaveY, x2: cx + r + ov, y2: eaveY, stroke: col, 'stroke-width': 2, 'stroke-opacity': 0.85 }));
  // Speichen
  for (const t of [0.33, 0.66]) {
    nodes.push(h('line', { x1: cx, y1: apexY, x2: cx - r + 2 * r * t, y2: eaveY, stroke: col, 'stroke-width': 1.2, 'stroke-opacity': 0.5 }));
  }
  // Mittelstange (gestrichelt)
  nodes.push(h('line', { x1: cx, y1: groundY, x2: cx, y2: apexY, stroke: '#c8ccd4', 'stroke-width': 2, 'stroke-dasharray': '9 7' }));
  // Rauchloch als dunkle Oeffnung
  nodes.push(h('circle', { cx, cy: apexY, r: rauchlochR, fill: '#0f1013', stroke: '#e8eaf0', 'stroke-width': 1.5, 'stroke-dasharray': '4 3' }));
  // Abdeckplane als kleine Kappe ueber dem Rauchloch
  nodes.push(h('polygon', {
    points: `${cx - capR},${apexY + 3} ${cx + capR},${apexY + 3} ${cx},${apexY - capH}`,
    fill: '#6b7280', 'fill-opacity': 0.9, stroke: '#c8ccd4', 'stroke-width': 1.5,
  }));
  return { nodes, d, r, eaveY, apexY, wallM, deltaM, hgtM, spec, rauchlochR, capR, capH, ov, hasWall };
}

export function sideViewSpec(el, planes = []) {
  const S = 60; // px pro Meter
  const padX = 130;
  const padT = 96;
  const padB = 76;
  const m0 = jurteProfile(el, 0, 0, S, false);
  const W = Math.round(m0.d * S + 2 * padX);
  const H = Math.round(m0.hgtM * S + padT + padB);
  const groundY = H - padB;
  const cx = W / 2;
  const hasWall = hasWallFor(el, planes);
  const prof = jurteProfile(el, cx, groundY, S, hasWall);
  const fs = 13;
  const fsDim = 12;
  const fsTitle = 18;
  const nodes = [];
  nodes.push(h('line', { x1: 14, y1: groundY, x2: W - 14, y2: groundY, stroke: '#8a8f98', 'stroke-width': 2 }));
  if (!hasWall) {
    nodes.push(h('text', {
      x: cx, y: (groundY + prof.eaveY) / 2 + 4, 'text-anchor': 'middle',
      'font-size': fs, 'font-family': 'sans-serif', fill: '#f59e0b',
    }, ['keine Seitenplanen eingeknöpft – Wand offen']));
  }
  const wallPlanes = planes.filter((p) => planeSides(p.type) > 0);
  if (wallPlanes.length) {
    const p = wallPlanes[0];
    const phPx = Math.min(planeHeightM(p, el), prof.wallM) * S;
    const thick = 7;
    nodes.push(h('polygon', {
      points: `${cx + prof.r},${groundY} ${cx + prof.r + thick},${groundY} ${cx + prof.r + thick},${groundY - phPx} ${cx + prof.r},${groundY - phPx}`,
      fill: p.color, 'fill-opacity': 0.5, stroke: p.color, 'stroke-width': 1.5,
    }));
    const pname = planeSpecOf(p.type, el.super === true).name;
    nodes.push(h('text', { x: cx + prof.r + thick + 8, y: groundY - phPx / 2 + 4, 'font-size': fs, 'font-family': 'sans-serif', fill: '#c9c2b4' }, [pname]));
  }
  if (el.abspannung === true) {
    const gx = cx + prof.r + prof.ov;
    nodes.push(h('line', { x1: gx, y1: prof.eaveY, x2: gx + 55, y2: groundY, stroke: '#e0a458', 'stroke-width': 1.5, 'stroke-dasharray': '6 4' }));
    nodes.push(h('circle', { cx: gx + 55, cy: groundY, r: 3, fill: '#e0a458' }));
    nodes.push(h('text', { x: gx + 60, y: (prof.eaveY + groundY) / 2, 'font-size': 11, 'font-family': 'sans-serif', fill: '#e0a458' }, ['Abspannleine']));
  }
  nodes.push(...prof.nodes);
  nodes.push(...dimLineH(cx - prof.r, groundY + 28, cx + prof.r, `Ø ${fmt(prof.d, 1)} m`, fsDim, 1.2));
  nodes.push(...dimLineV(52, groundY, prof.apexY, `H ${fmt(prof.hgtM, 2)} m`, fsDim, 1.2));
  nodes.push(...dimLineV(cx + prof.r + 48, prof.eaveY, prof.apexY, `Δ ${fmt(prof.deltaM, 2)} m`, fsDim, 1.2));
  nodes.push(h('text', { x: cx + 12, y: prof.apexY + 24, 'font-size': fs, 'font-family': 'sans-serif', fill: '#c8ccd4' }, [`Mittelstange · Rauchloch Ø ${fmt((prof.spec.rauchloch * prof.d) / prof.spec.d, 2)} m`]));
  nodes.push(h('text', { x: cx + prof.capR + 8, y: prof.apexY - prof.capH / 2 + 4, 'font-size': fs, 'font-family': 'sans-serif', fill: '#c9c2b4' }, ['Abdeckplane']));
  nodes.push(h('text', { x: cx - prof.r - 12, y: prof.eaveY + 18, 'text-anchor': 'end', 'font-size': fs, 'font-family': 'sans-serif', fill: '#c8ccd4' }, [`Eckstange (${nLabel(el)}×, je ${fmt(prof.wallM, 2)} m)`]));
  nodes.push(h('text', { x: cx + prof.r + 12, y: (prof.eaveY + prof.apexY) / 2 - 14, 'font-size': fs, 'font-family': 'sans-serif', fill: '#c8ccd4' }, [`Dachneigung ${prof.spec.dachneigung}°`]));
  const custom = el.label && el.label !== SYMBOLS[el.type].label ? ` (${el.label})` : '';
  nodes.push(h('text', { x: cx, y: 32, 'text-anchor': 'middle', 'font-size': fsTitle, 'font-weight': 'bold', 'font-family': 'sans-serif', fill: '#d6d9de' }, [`Seitenansicht – ${SYMBOLS[el.type].label}${custom}`]));
  if (isOvalType(el.type)) {
    nodes.push(h('text', { x: cx, y: 52, 'text-anchor': 'middle', 'font-size': fs, 'font-family': 'sans-serif', fill: '#c8ccd4' }, [`Länge ${fmt(el.w, 2)} m · Ø ${fmt(el.h, 1)} m · ${el.segs || 1}× Zwischendachteil à 157 cm (Grundriss zeigt die ovale Form)`]));
  }
  return { W, H, nodes };
}

// Seitenansicht aller Jurten nebeneinander (Uebersicht); jede Jurte ist anklickbar (data-jurte-id).
export function sideViewMultiSpec(jurtas, plan) {
  const S = 60;
  const gap = 80;
  const padX = 90;
  const padT = 108;
  const padB = 100;
  const sorted = [...jurtas].sort((a, b) => a.x - b.x || a.y - b.y);
  const planesOf = (el) => plan.elements.filter((p) => isPlaneType(p.type) && p.jurteId === el.id);
  const items = sorted.map((el) => ({ el, hasWall: hasWallFor(el, planesOf(el)), prof: jurteProfile(el, 0, 0, S, false) }));
  const groundW = items.reduce((a, it) => a + it.prof.d * S, 0) + gap * (items.length - 1);
  const maxH = Math.max(...items.map((it) => it.prof.hgtM * S));
  const W = Math.round(groundW + 2 * padX);
  const H = Math.round(maxH + padT + padB);
  const groundY = H - padB;
  const fs = 12;
  const fsDim = 11;
  const fsTitle = 18;
  const nodes = [];
  nodes.push(h('line', { x1: 14, y1: groundY, x2: W - 14, y2: groundY, stroke: '#8a8f98', 'stroke-width': 2 }));
  let x = padX;
  let tallest = items[0];
  for (const it of items) {
    const cx = x + (it.prof.d * S) / 2;
    it.cx = cx;
    if (it.prof.hgtM > tallest.prof.hgtM) tallest = it;
    nodes.push(h('g', { 'data-jurte-id': it.el.id, cursor: 'pointer' }, jurteProfile(it.el, cx, groundY, S, it.hasWall).nodes));
    const lbl = SYMBOLS[it.el.type].label;
    const custom = it.el.label && it.el.label !== lbl ? ` – ${it.el.label}` : '';
    nodes.push(h('text', {
      x: cx, y: groundY - it.prof.hgtM * S - it.prof.capH - 14, 'text-anchor': 'middle',
      'font-size': fs, 'font-family': 'sans-serif', fill: it.hasWall ? '#d6d9de' : '#f59e0b', 'pointer-events': 'none',
    }, [`${lbl}${custom}${it.hasWall ? '' : ' · ohne Planen'}`]));
    nodes.push(...dimLineH(cx - it.prof.r, groundY + 26, cx + it.prof.r, `Ø ${fmt(it.prof.d, 1)} m`, fsDim, 1.2));
    x += it.prof.d * S + gap;
  }
  nodes.push(...dimLineV(46, groundY, groundY - tallest.prof.hgtM * S, `H ${fmt(tallest.prof.hgtM, 2)} m`, fsDim, 1.2));
  nodes.push(h('text', { x: W / 2, y: 32, 'text-anchor': 'middle', 'font-size': fsTitle, 'font-weight': 'bold', 'font-family': 'sans-serif', fill: '#d6d9de' }, [`Seitenansicht – ${items.length} Jurten (Klick auf eine Jurte wählt sie einzeln aus)`]));
  return { W, H, nodes };
}

function nLabel(el) {
  return cornerCount(el);
}

// Wand existiert bei Jurten nur mit eingeknöpften Seitenplanen; bei der Kohte ist sie
// in den Kohtenblättern integriert (abhaengig von der S-Variante, KOHTE_SW).
function hasWallFor(el, planes) {
  if (el.type === 'kohte') return wallHeight(el) > 0.01;
  return planes.some((p) => planeSides(p.type) > 0);
}

export function explodedSpec(el, plan) {
  const parts = explodedParts(plan, el);
  const barS = 16; // px pro Meter fuer Stangen-Balken
  const x0 = 28;
  const padT = 58;
  const padB = 24;
  const fs = 14;
  const fsTitle = 18;
  const rowHs = parts.map((p) => (p.area !== undefined ? 44 : Math.max(p.length * barS + 30, 44)));
  const maxBar = Math.max(...parts.filter((p) => p.area !== undefined).map((p) => p.length * barS), 60);
  const W = Math.ceil(x0 + Math.max(maxBar, 120) + 24 + 400);
  const H = Math.ceil(padT + rowHs.reduce((a, b) => a + b, 0) + padB);
  const nodes = [];
  const customE = el.label && el.label !== SYMBOLS[el.type].label ? ` (${el.label})` : '';
  nodes.push(h('text', { x: W / 2, y: 34, 'text-anchor': 'middle', 'font-size': fsTitle, 'font-weight': 'bold', 'font-family': 'sans-serif', fill: '#d6d9de' }, [`Stückliste (Explosionszeichnung) – ${SYMBOLS[el.type].label}${customE}`]));
  let y = padT;
  parts.forEach((p, i) => {
    const rowH = rowHs[i];
    const cy = y + rowH / 2;
    if (p.area !== undefined) {
      const wpx = Math.max(p.length * barS, 24);
      const hpx = Math.max((p.width || 1.5) * barS, 12);
      nodes.push(h('rect', { x: x0, y: cy - hpx / 2, width: wpx, height: hpx, fill: '#9e8b6e', 'fill-opacity': 0.5, stroke: '#7a6a53', 'stroke-width': 1.5 }));
      nodes.push(h('text', { x: x0 + wpx + 14, y: cy + 5, 'font-size': fs, 'font-family': 'sans-serif', fill: '#d6d9de' }, [`${p.count}× ${p.kind} – ${fmt(p.area, 2)} m² (${fmt(p.length, 2)} × ${fmt(p.width || 1.5, 1)} m)`]));
    } else {
      const len = p.length * barS;
      nodes.push(h('line', { x1: x0 + 14, y1: cy + len / 2, x2: x0 + 14, y2: cy - len / 2, stroke: '#9aa0aa', 'stroke-width': 3, 'stroke-linecap': 'round' }));
      nodes.push(h('text', { x: x0 + 32, y: cy + 5, 'font-size': fs, 'font-family': 'sans-serif', fill: '#d6d9de' }, [`${p.count}× ${p.kind} – ${fmt(p.length, 2)} m`]));
    }
    y += rowH;
  });
  return { W, H, nodes };
}

export function renderSpecial(svg, mode, el, plan, W, H) {
  svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
  svg.replaceChildren();
  if (!el) {
    svg.appendChild(hSvg(h('g', {}, [
      h('rect', { x: 0, y: 0, width: W, height: H, fill: '#17181b' }),
      h('text', { x: W / 2, y: H / 2, 'text-anchor': 'middle', 'font-size': 18, 'font-family': 'sans-serif', fill: '#8a8f98' }, ['Jurte auswählen oder platzieren…']),
    ])));
    return;
  }
  const planes = plan.elements.filter((p) => isPlaneType(p.type) && p.jurteId === el.id);
  const spec = mode === 'side'
    ? sideViewSpec(el, planes)
    : mode === 'side-multi'
      ? sideViewMultiSpec(plan.elements.filter((e) => isJurteType(e.type)), plan)
      : explodedSpec(el, plan);
  svg.setAttribute('viewBox', `0 0 ${spec.W} ${spec.H}`);
  svg.appendChild(hSvg(h('g', { id: 'special' }, [
    h('rect', { x: 0, y: 0, width: spec.W, height: spec.H, fill: '#17181b' }),
    ...spec.nodes,
  ])));
}

function renderPlanArea(plan) {
  const kids = [
    h('rect', {
      x: 0, y: 0, width: plan.width, height: plan.height,
      fill: '#17181b',
      stroke: '#3a3d44', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'data-bg': '1',
    }),
  ];
  if (plan.showGrid && plan.gridSize > 0) {
    for (let x = plan.gridSize; x < plan.width; x += plan.gridSize) {
      kids.push(h('line', { x1: x, y1: 0, x2: x, y2: plan.height, stroke: '#26282e', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }));
    }
    for (let y = plan.gridSize; y < plan.height; y += plan.gridSize) {
      kids.push(h('line', { x1: 0, y1: y, x2: plan.width, y2: y, stroke: '#26282e', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke', 'pointer-events': 'none' }));
    }
  }
  return hSvg(h('g', { id: 'plan-area' }, kids));
}

export function renderElement(el, plan, k, view, opts = {}) {
  const showLabels = !opts.layers || opts.layers.labels !== false;
  if (isPlaneType(el.type)) {
    const parent = el.jurteId ? plan.elements.find((j) => j.id === el.jurteId && isJurteType(j.type)) : null;
    if (!parent) return h('g', { class: 'element plane-orphan', 'data-el-id': el.id });
    const g = h('g', { class: 'element', 'data-el-id': el.id });
    let cx = parent.x;
    let cy = parent.y;
    if (el.type === 'abdeckplane') {
      const spec = jurteSpec(parent.type);
      const r = ((spec.rauchloch * Math.min(parent.w, parent.h)) / spec.d) / 2;
      g.children.push(h('circle', { cx: parent.x, cy: parent.y, r, fill: el.color, 'fill-opacity': 0.55, stroke: el.color, 'stroke-width': 0.25 }));
    } else {
      const pts = planeGeometry(el, parent);
      cx = pts.reduce((s, p) => s + p.x, 0) / pts.length;
      cy = pts.reduce((s, p) => s + p.y, 0) / pts.length;
      g.children.push(h('polygon', {
        points: pts.map((p) => `${p.x.toFixed(3)},${p.y.toFixed(3)}`).join(' '),
        fill: el.color, 'fill-opacity': 0.4, stroke: el.color, 'stroke-width': 0.25,
      }));
    }
    if (el.label && showLabels) {
      const tp = view.textPx || 14;
      g.children.push(h('text', {
        class: 'el-label', 'pointer-events': 'none',
        transform: `translate(${cx} ${cy}) scale(${1 / k})`,
        'text-anchor': 'middle', 'dominant-baseline': 'central',
        'font-size': tp * 0.9, 'font-family': 'sans-serif', fill: '#c9c2b4',
      }, [el.label]));
    }
    return g;
  }
  const sym = SYMBOLS[el.type];
  const outer = h('g', { class: 'element', 'data-el-id': el.id, transform: `translate(${el.x} ${el.y})` });
  if (sym) {
    outer.children.push(h('g', { transform: `rotate(${el.rotation || 0})` }, sym.draw(h, el)));
  }
  if (el.label && showLabels) {
    const tp = view.textPx || 14;
    const centered = el.type === 'text';
    outer.children.push(h('text', {
      class: 'el-label', 'pointer-events': 'none',
      transform: `translate(0 ${centered ? 0 : el.h / 2 + 1.1}) scale(${1 / k})`,
      'text-anchor': 'middle',
      'dominant-baseline': centered ? 'central' : 'hanging',
      'font-size': centered ? tp * 1.25 : tp,
      'font-family': 'sans-serif',
      fill: '#d6d9de',
    }, [el.label]));
  }
  return outer;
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
    kids.push(h('rect', { x: x + i * seg, y, width: seg, height: 7, fill: i % 2 ? '#e8eaf0' : '#17181b', stroke: '#8a8f98', 'stroke-width': 1 }));
  }
  kids.push(h('text', { x, y: y + 7 + tp * 0.9, 'font-size': tp * 0.8, 'font-family': 'sans-serif', fill: '#e8eaf0' }, ['0']));
  kids.push(h('text', { x: x + px, y: y + 7 + tp * 0.9, 'text-anchor': 'end', 'font-size': tp * 0.8, 'font-family': 'sans-serif', fill: '#e8eaf0' }, [`${m} m`]));
  return h('g', { class: 'scalebar' }, kids);
}

function titleNode(plan, W, H, tp) {
  const meta = plan.meta || {};
  const lines = [meta.title || plan.name, meta.event, [meta.date, meta.author].filter(Boolean).join(' · ')].filter(Boolean);
  if (!lines.length) return null;
  const width = Math.max(...lines.map((l) => l.length)) * tp * 0.6 + 24;
  const height = lines.length * (tp + 6) + 12;
  const gx = W - width - 14;
  const gy = H - height - 14;
  const kids = [h('rect', { x: gx, y: gy, width, height, rx: 6, fill: '#ffffff', 'fill-opacity': 0.88, stroke: '#3a3d44', 'stroke-width': 1 })];
  lines.forEach((l, i) => {
    kids.push(h('text', {
      x: gx + 12, y: gy + 12 + tp * 0.85 + i * (tp + 6),
      'font-size': i === 0 ? tp * 1.05 : tp * 0.9,
      'font-weight': i === 0 ? 'bold' : 'normal',
      'font-family': 'sans-serif', fill: '#d6d9de',
    }, [l]));
  });
  return h('g', { class: 'titleblock' }, kids);
}

function renderOverlays(plan, W, H, k, view) {
  const tp = view.textPx || 14;
  const ov = plan.overlays || {};
  const kids = [];
  if (ov.scaleBar) kids.push(scaleBarNode(26, H - 40, k, tp));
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

export function downloadBlob(blob, filename) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}
