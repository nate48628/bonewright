// Finer drawing tools for the rarer cards: metal lines, scrolls, stained glass, vaults,
// candle light and mist. Used by art-scenes.mjs and art-finery.mjs. Everything returns SVG, like ink.mjs.
import { INK, between, blob, form, pen, points, rand, spiral, together } from './ink.mjs';

const rad = (d) => (d * Math.PI) / 180;
export const at = (inner, x, y, r = 0, s = 1, sy = s) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s} ${sy})">${inner}</g>`;
/** Draws the same on both sides of a middle line. */
export const both = (f, middle = 250) => f(1) + at(f(-1), middle * 2, 0, 0, -1, 1);
export const list = (n, f) => Array.from({ length: n }, (_, i) => f(i, n > 1 ? i / (n - 1) : 0)).join('');
export const faint = (inner, o) => `<g opacity="${o}">${inner}</g>`;

// ---------- light and colour ----------
/** What a picture needs in its <defs>: soft edges, and the gradients it uses. */
const gradients = [];
export const defs = (picture) => [2, 5, 12, 26].map((b) => `<filter id="soft${b}" x="-40%" y="-40%" width="180%" height="180%"><feGaussianBlur stdDeviation="${b}"/></filter>`).join('') + gradients.filter((g) => picture.includes(`#${/id="(\w+)"/.exec(g)[1]})`)).join('');
export const soft = (inner, blur = 5, o = 1) => `<g filter="url(#soft${blur})" opacity="${o}">${inner}</g>`;
/** A gradient to fill something with. Colours from the start to the end, at an angle: 90 is downwards. */
export function blend(colors, angle = 90) {
  const id = `b${gradients.length}`, [x, y] = [Math.cos(rad(angle)) / 2, Math.sin(rad(angle)) / 2];
  gradients.push(`<linearGradient id="${id}" x1="${0.5 - x}" y1="${0.5 - y}" x2="${0.5 + x}" y2="${0.5 + y}">${colors.map((c, i) => `<stop offset="${i / (colors.length - 1)}" stop-color="${c}"/>`).join('')}</linearGradient>`);
  return `url(#${id})`;
}
export function glow(x, y, r, c, o = 0.8, ry = r) {
  const id = `b${gradients.length}`;
  gradients.push(`<radialGradient id="${id}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset=".45" stop-color="${c}" stop-opacity="${o * 0.42}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient>`);
  return `<ellipse cx="${x}" cy="${y}" rx="${r}" ry="${ry}" fill="url(#${id})"/>`;
}
export const fill = (h, colors) => `<rect x="-20" y="-20" width="540" height="${h + 40}" fill="${blend(colors)}"/>`;
/** Darkens the edges, which draws the eye to the middle. */
export function vignette(h, c = '#000', o = 0.7, x = 250, y = h * 0.42) {
  const id = `b${gradients.length}`;
  gradients.push(`<radialGradient id="${id}" gradientUnits="userSpaceOnUse" cx="${x}" cy="${y}" r="${h * 0.72}"><stop offset=".45" stop-color="${c}" stop-opacity="0"/><stop offset="1" stop-color="${c}" stop-opacity="${o}"/></radialGradient>`);
  return `<rect x="-20" y="-20" width="540" height="${h + 40}" fill="url(#${id})"/>`;
}
export const mist = (y, c, o = 0.5, n = 5) => soft(list(n, () => `<ellipse cx="${between(0, 500)}" cy="${y + between(-16, 16)}" rx="${between(110, 210)}" ry="${between(10, 24)}" fill="${c}"/>`), 12, o);
/** Broad, soft beams of light from a point. */
export const beams = (x, y, r, c, o, { from = 0, to = 360, n = 14, wide = 0.09 } = {}) => soft(list(n, (i) => {
  const a = rad(from + ((to - from) * (i + between(0.2, 0.8))) / n), w = wide * between(0.5, 1.3);
  return `<path d="M${x} ${y}L${x + Math.cos(a - w) * r} ${y + Math.sin(a - w) * r}L${x + Math.cos(a + w) * r} ${y + Math.sin(a + w) * r}Z" fill="${c}"/>`;
}), 5, o);

// ---------- metal ----------
export const SILVER = ['#5d7590', '#a9bed2', '#f4fbff'], GOLD = ['#8f5a16', '#e0a83a', '#fff0b4'], ORCHID = ['#6d4596', '#b98ad6', '#fbe6ff'], BRASS = ['#6f451b', '#c08a42', '#f6dca0'];
const shift = (pts, d) => pts.map(([x, y]) => [x - d * 0.6, y - d]);
/** A line of metal: dark edge, body and a thin light on top. */
export const metal = (line, w, [low, mid, high] = GOLD, { edge = 4, taper = 0.2 } = {}) => {
  const pts = points(typeof line === 'string' || line.length > 12 ? line : line.map((p) => p.join(',')).join(' '));
  return together(
  () => pen(pts, { w: w + edge, wob: 0.7, taper }), () => pen(pts, { w, color: low, wob: 0.7, taper }), () => pen(shift(pts, w * 0.12), { w: w * 0.72, color: mid, wob: 0.7, taper }), () => pen(shift(pts, w * 0.24), { w: w * 0.24, color: high, wob: 0.7, taper: 0.35 }));
};
/** A curve that winds up tighter and tighter, like wrought iron. Bend is in turns per 1000 units. */
export function vine(x, y, angle, length, from, to, power = 1.8) {
  const n = Math.ceil(length / 2.5), step = length / n, out = [[x, y]];
  let a = rad(angle);
  for (let i = 1; i <= n; i++) {
    a += ((from + (to - from) * (i / n) ** power) / 1000) * 6.2832 * step;
    x += Math.cos(a) * step;
    y += Math.sin(a) * step;
    out.push([x, y]);
  }
  return out;
}
const along = (pts, t) => {
  const i = Math.min(pts.length - 2, Math.max(1, Math.round(t * (pts.length - 1)))), [a, b] = [pts[i - 1], pts[i + 1]];
  return [...pts[i], (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI];
};
export const leaf = (x, y, angle, size, [low, mid, high] = GOLD) => at(form('0,0! 8,-9 22,-10 40,0! 24,9 9,8', mid, { shade: low, shadeBox: [0, 0, 44, 14], hatch: false, w: 3, sketch: false }) + pen('6,0 30,-1', { w: 1.8, color: high, wob: 0.4 }), x, y, angle, size / 40);
/** A scroll with a smaller one growing out of it, and leaves. dir 1 winds to the right, -1 to the left. */
export function scroll(x, y, angle, size, colors = GOLD, dir = 1, { leaves = 3, w = size * 0.05 } = {}) {
  const main = vine(x, y, angle, size * 1.9, 0.4 * dir * (100 / size), 24 * dir * (100 / size)), [bx, by, ba] = along(main, 0.26);
  const side = vine(bx, by, ba - 20 * dir, size * 0.95, -3 * dir * (100 / size), -44 * dir * (100 / size), 1.5);
  return list(leaves, (i) => { const [lx, ly, la] = along(main, 0.16 + i * 0.15); return leaf(lx, ly, la - 52 * dir, size * (0.26 - i * 0.03), colors); }) +
    metal(side, w * 0.8, colors) + metal(main, w, colors) + bead(...along(main, 1).slice(0, 2), w * 0.85, colors) + bead(...along(side, 1).slice(0, 2), w * 0.65, colors);
}
export const bead = (x, y, r, [low, mid, high] = GOLD) => form(blob(x, y, r), mid, { shade: low, shadeBox: [x + r * 0.15, y - r, x + r, y + r], hatch: false, w: 2.6, sketch: false }) + `<circle cx="${x - r * 0.35}" cy="${y - r * 0.35}" r="${r * 0.26}" fill="${high}"/>`;
/** A cut stone in a setting. */
export function gem(x, y, r, c, [low, mid, high] = GOLD, tall = 1.25) {
  const [dark, body, light] = c, p = (a, k) => `${Math.cos(rad(a)) * r * k},${Math.sin(rad(a)) * r * k * tall}!`;
  const ring = (k) => [0, 45, 90, 135, 180, 225, 270, 315].map((a) => p(a + 22.5, k)).join(' ');
  return at(glow(0, 0, r * 2.6, light, 0.35) + form(ring(1.28), mid, { shade: low, hatch: false, w: 4, sketch: false }) + form(ring(1), body, { shade: dark, hatch: false, w: 2.6, sketch: false }) +
    `<path d="M${p(202.5, 0.94).replace('!', '')}L${p(247.5, 0.94).replace('!', '')}L${p(247.5, 0.5).replace('!', '')}L${p(202.5, 0.5).replace('!', '')}Z" fill="${light}"/>` + pen(ring(0.52), { w: 1.6, color: light, closed: true, taper: 0, wob: 0.3 }) + `<circle cx="${-r * 1.1}" cy="${-r * 1.1}" r="${r * 0.12}" fill="${high}"/>`, x, y);
}
export const RUBY = ['#6d0f1c', '#c3283a', '#ffb3a8'], SAPPHIRE = ['#17316e', '#3f7fd6', '#cfeaff'], AMETHYST = ['#4a1a78', '#a04fe0', '#f3d3ff'], EMERALD = ['#0f4a3a', '#2f9b72', '#c8ffe2'];
export const sparkle = (x, y, r, c = '#fffbe8') => glow(x, y, r * 1.5, c, 0.55) + `<path d="M${x} ${y - r}Q${x + r * 0.1} ${y - r * 0.1} ${x + r * 0.72} ${y}Q${x + r * 0.1} ${y + r * 0.1} ${x} ${y + r}Q${x - r * 0.1} ${y + r * 0.1} ${x - r * 0.72} ${y}Q${x - r * 0.1} ${y - r * 0.1} ${x} ${y - r}Z" fill="${c}"/>`;
export const stars = (n, [x1, y1, x2, y2], c = '#f4f0e0') => list(n, (i) => (i % 6 ? `<circle cx="${between(x1, x2)}" cy="${between(y1, y2)}" r="${between(0.7, 2.3)}" fill="${c}" opacity="${between(0.4, 1)}"/>` : sparkle(between(x1, x2), between(y1, y2), between(5, 11), c)));

// ---------- buildings ----------
/** The outline of a pointed arch that stands on y. */
export function arch(x, y, w, h) {
  const r = w * 0.98, spring = y - h + Math.sqrt(r * r - (r - w / 2) ** 2), out = [[x - w / 2, y], [x - w / 2, spring]];
  const top = Math.acos((r - w / 2) / r);
  for (let i = 1; i <= 12; i++) { const a = Math.PI + (top * i) / 12; out.push([x - w / 2 + r + Math.cos(a) * r, spring + Math.sin(a) * r]); }
  for (let i = 11; i >= 0; i--) { const a = -(top * i) / 12; out.push([x + w / 2 - r + Math.cos(a) * r, spring + Math.sin(a) * r]); }
  return [...out, [x + w / 2, y], [x - w / 2, y]];
}
const path = (pts) => 'M' + pts.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L') + 'Z';
/** A tall window of coloured glass with light behind it. */
export function lancet(x, y, w, h, glass, { lead = '#0d0b12', o = 1 } = {}) {
  const id = `b${gradients.length}`, shape = arch(x, y, w, h);
  gradients.push(`<clipPath id="${id}"><path d="${path(shape)}"/></clipPath>`);
  const cols = w > 46 ? 3 : 2, rows = Math.max(4, Math.round(h / (w / cols) / 1.5));
  const panes = list(rows, (r) => list(cols, (c) => `<rect x="${x - w / 2 + (c * w) / cols}" y="${y - h + (r * h) / rows}" width="${w / cols + 0.5}" height="${h / rows + 0.5}" fill="${glass[Math.floor(rand() * glass.length)]}" opacity="${between(0.7, 1)}"/>`));
  const bars = list(rows - 1, (r) => pen([[x - w / 2, y - h + ((r + 1) * h) / rows], [x + w / 2, y - h + ((r + 1) * h) / rows + between(-3, 3)]], { w: 2, color: lead, taper: 0 })) + list(cols - 1, (c) => pen([[x - w / 2 + ((c + 1) * w) / cols, y], [x - w / 2 + ((c + 1) * w) / cols, y - h]], { w: 3, color: lead, taper: 0 }));
  return `<g opacity="${o}"><g clip-path="url(#${id})">${panes}${glow(x, y - h * 0.62, w * 0.8, '#fff', 0.55, h * 0.4)}${bars}</g>${pen(shape, { w: Math.max(3.5, w * 0.1), color: lead, taper: 0, wob: 0.8 })}</g>`;
}
/** A round window: petals of glass around a middle. */
export function rose(x, y, r, glass, { petals = 12, lead = '#0d0b12' } = {}) {
  const petal = (a, r1, r2, k, c) => { const p = (d, q) => [x + Math.cos(rad(a + d)) * q, y + Math.sin(rad(a + d)) * q]; return `<path d="M${p(0, r1)}Q${p(-k, (r1 + r2) / 2)} ${p(-k * 0.8, r2 * 0.92)}Q${p(0, r2 * 1.1)} ${p(k * 0.8, r2 * 0.92)}Q${p(k, (r1 + r2) / 2)} ${p(0, r1)}Z" fill="${c}" stroke="${lead}" stroke-width="${r * 0.022}"/>`; };
  const pick = (i) => glass[i % glass.length], step = 360 / petals;
  return `<circle cx="${x}" cy="${y}" r="${r}" fill="${lead}"/>` + list(petals, (i) => petal(i * step, r * 0.34, r * 0.8, step * 0.44, pick(i))) + list(petals, (i) => { const a = rad((i + 0.5) * step); return `<circle cx="${x + Math.cos(a) * r * 0.86}" cy="${y + Math.sin(a) * r * 0.86}" r="${r * 0.082}" fill="${pick(i + 1)}"/>`; }) +
    list(petals / 2, (i) => petal(i * step * 2 + step, r * 0.1, r * 0.32, step * 0.8, pick(i + 2))) + `<circle cx="${x}" cy="${y}" r="${r * 0.1}" fill="#fff"/>` + glow(x, y, r * 1.05, '#fff', 0.42) + pen(blob(x, y, r), { w: r * 0.07, color: lead, taper: 0, wob: 0.8 });
}
/** A hall of pointed arches, one behind the other, that gets lighter with distance. colors goes from near to far. */
export const nave = (x, y, w, h, colors, { shrink = 0.72, floor = 0.1 } = {}) => list(colors.length, (n) => {
  const i = colors.length - 1 - n, k = shrink ** i, foot = y - h * floor * (1 - k) * 2.2, inner = arch(x, foot, w * k * 0.72, h * k * 0.86), outer = [[x - 400, foot + 200], [x - 400, -200], [x + 400, -200], [x + 400, foot + 200]];
  const c = colors[i];
  return `<path d="${path(outer)}${path([...inner].reverse())}" fill="${c}" fill-rule="evenodd"/>` + pen(inner, { w: 7 * k, color: INK, taper: 0, wob: 1, o: 0.75 - i * 0.12 }) + faint(pen(arch(x, foot, w * k * 0.78, h * k * 0.9), { w: 3 * k, color: '#fff', taper: 0, wob: 1 }), 0.16) +
    [-1, 1].map((d) => list(3, (j) => pen([[x + d * w * k * (0.385 + j * 0.028), foot], [x + d * w * k * (0.385 + j * 0.028), foot - h * k * 0.5]], { w: 2.4 * k, o: 0.42, wob: 0.8 })) + form([[-0.03, 0.5], [0.13, 0.5], [0.115, 0.545], [-0.015, 0.545]].map(([a, b]) => [x + d * w * k * (0.36 + a), foot - h * k * b]), c, { w: 3 * k, sketch: false })).join('');
});
/** A tower with a pointed roof and lit windows. */
export const tower = (x, y, w, h, c, light = null) => form(`${x - w / 2},${y}! ${x - w / 2},${y - h * 0.62}! ${x - w * 0.62},${y - h * 0.64}! ${x - w * 0.5},${y - h * 0.68}! ${x},${y - h}! ${x + w * 0.5},${y - h * 0.68}! ${x + w * 0.62},${y - h * 0.64}! ${x + w / 2},${y - h * 0.62}! ${x + w / 2},${y}!`, c, { w: 2.6, sketch: false }) + pen(`${x},${y - h} ${x},${y - h - w * 0.5}`, { w: 2.4 }) + pen(`${x - w * 0.14},${y - h - w * 0.28} ${x + w * 0.14},${y - h - w * 0.28}`, { w: 2 }) +
  (light ? [[0, 0.5], [0, 0.3]].map(([dx, k]) => `<path d="${path(arch(x + dx * w, y - h * k + h * 0.05, w * 0.24, h * 0.12))}" fill="${light}"/>`).join('') : '');
export const abbey = (x, y, s, c, light) => at(tower(-92, 0, 34, 150, c, light) + tower(92, 0, 34, 150, c, light) + form('-78,0! -78,-66! 0,-126! 78,-66! 78,0!', c, { w: 2.6, sketch: false }) + tower(-44, -50, 18, 92, c) + tower(44, -50, 18, 92, c) + tower(0, -70, 26, 150, c, light) + (light ? rose(0, -58, 17, [light, '#fff4d0'], { petals: 8, lead: INK }) + [-30, 0, 30].map((d) => `<path d="${path(arch(d, 0, 16, 32))}" fill="${light}"/>`).join('') : ''), x, y, 0, s);
export const gear = (x, y, r, n, [low, mid, high] = BRASS) => {
  const teeth = Array.from({ length: n * 4 }, (_, i) => { const a = rad((i * 90) / n), k = i % 4 < 2 ? 1 : 0.84; return [x + Math.cos(a) * r * k, y + Math.sin(a) * r * k]; });
  return form(teeth, mid, { shade: low, shadeBox: [x + r * 0.1, y - r, x + r, y + r], w: 3.4, sketch: false }) + form(blob(x, y, r * 0.58), low, { w: 2.6, sketch: false }) + list(5, (i) => { const a = rad(i * 72 + 18); return metal([[x, y], [x + Math.cos(a) * r * 0.34, y + Math.sin(a) * r * 0.34], [x + Math.cos(a) * r * 0.68, y + Math.sin(a) * r * 0.68]], r * 0.11, [low, mid, high], { taper: 0 }); }) + bead(x, y, r * 0.17, [low, mid, high]);
};

// ---------- things ----------
export const candle = (x, y, h, w = 12, light = '#ffcf7a') => glow(x, y - h - w, w * 6, light, 0.6) + form(`${x - w / 2},${y}! ${x - w / 2},${y - h}! ${x + w / 2},${y - h}! ${x + w / 2},${y}!`, '#f0e4d0', { shade: '#bda98c', hatch: false, w: 2.6, sketch: false }) + form(`${x},${y - h - w * 2.3}! ${x + w * 0.5},${y - h - w * 0.8} ${x},${y - h} ${x - w * 0.5},${y - h - w * 0.8}`, light, { w: 2, sketch: false }) + `<ellipse cx="${x}" cy="${y - h - w * 0.6}" rx="${w * 0.16}" ry="${w * 0.4}" fill="#fff"/>`;
/** Hangs from the top at (x, 0). */
export const chandelier = (x, y, s, colors = GOLD, light) => pen([[x, -20], [x, y - 60 * s]], { w: 5 * s, taper: 0 }) + pen([[x, -20], [x, y - 60 * s]], { w: 2 * s, color: colors[1], taper: 0 }) + at(
  both((d) => metal(vine(0, -10, 20, 95, 0, -26, 1.3), 6, colors) + metal(vine(0, 14, 30, 120, 0, -22, 1.2), 7, colors) + scroll(0, -44, -20, 34, colors, 1, { leaves: 1 }), 0) + [[-92, 6, 1], [92, 6, 1], [-54, -20, 0.9], [54, -20, 0.9], [0, -2, 1.1]].map(([cx, cy, k]) => form(`${cx - 13 * k},${cy}! ${cx + 13 * k},${cy}! ${cx + 5 * k},${cy + 9 * k} ${cx - 5 * k},${cy + 9 * k}`, colors[1], { w: 2.6, sketch: false }) + candle(cx, cy, 26 * k, 8 * k, light)).join('') + bead(0, 34, 10, colors) + form('0,72! 9,52 0,42 -9,52', colors[1], { w: 2.6, sketch: false }), x, y, 0, s);
export function cloud(x, y, s, c, shade) {
  return at(form('-120,14 -132,-14 -104,-34 -78,-26 -66,-58 -26,-70 4,-48 34,-72 74,-58 82,-28 114,-32 134,-4 116,16! 40,20 -40,18', c, { shade, shadeBox: [-140, -6, 140, 26], hatch: false, w: 4, sketch: false }) + [[-70, -20, 20, 1], [-14, -34, 25, 1], [62, -30, 22, -1], [100, -10, 13, -1]].map(([a, b, r, d]) => pen(spiral(a, b, r, 1.5, 0.6, d), { w: 3, o: 0.7 })).join(''), x, y, 0, s);
}
/** A row of curling waves. */
export const waves = (y, size, n, c, shade, foam, shift = 0) => list(n, (i) => {
  const s = size / 100;
  return at(form('-90,60! -70,10 -40,-34 4,-52 44,-44 58,-20 44,-2 24,-6 30,-22! 14,-26 4,0 26,30 90,44! 90,260! -90,260!', c, { shade, shadeBox: [-10, 6, 90, 260], w: 4, sketch: false, gap: 12 }) + pen('-66,8 -38,-26 4,-42 42,-36', { w: 5, color: foam, wob: 1 }) + pen(spiral(34, -18, 13, 1.3, 3.6, 1), { w: 3.4, color: foam }) + pen('-50,34 -28,10 -4,2', { w: 2.4, color: foam, o: 0.7 }), shift + i * size * 1.18, y + (i % 2) * size * 0.08, 0, s);
});
export const drape = (x1, x2, h, [low, mid, high], folds = 5) => form(`${x1},-30! ${x2},-30! ${x2 - (x2 - x1) * 0.1},${h * 0.35} ${x1 + (x2 - x1) * 0.55},${h * 0.62} ${x1 + (x2 - x1) * 0.34},${h * 0.8} ${x1 + (x2 - x1) * 0.42},${h + 40}! ${x1},${h + 40}!`, mid, { shade: low, shadeBox: [x1 + (x2 - x1) * 0.5, -30, x2, h * 0.7], w: 5 }) +
  list(folds, (i, t) => pen([[x1 + (x2 - x1) * (0.1 + t * 0.78), -30], [x1 + (x2 - x1) * (0.09 + t * 0.7), h * 0.3], [x1 + (x2 - x1) * (0.06 + t * 0.36), h * 0.64], [x1 + (x2 - x1) * (0.05 + t * 0.27), h * 0.8]], { w: 5 - i * 0.4, color: i % 2 ? low : high, o: 0.75 }));
export const web = (x, y, r, c, { spokes = 11, rings = 6, from = 0, to = 360, o = 0.9 } = {}) => {
  const a = (i) => rad(from + ((to - from) * i) / spokes), jag = Array.from({ length: spokes + 1 }, () => between(0.95, 1.05));
  return faint(list(spokes + 1, (i) => pen([[x, y], [x + Math.cos(a(i)) * r * jag[i], y + Math.sin(a(i)) * r * jag[i]]], { w: 2.2, color: c, taper: 0.05, wob: 1 })) + list(rings, (k) => list(spokes, (i) => {
    const q = (r * (k + 1)) / (rings + 0.5), [p1, p2] = [i, i + 1].map((j) => [x + Math.cos(a(j)) * q * jag[j], y + Math.sin(a(j)) * q * jag[j]]);
    return pen([p1, [(p1[0] + p2[0]) / 2 + (x - (p1[0] + p2[0]) / 2) * 0.17, (p1[1] + p2[1]) / 2 + (y - (p1[1] + p2[1]) / 2) * 0.17], p2], { w: 1.6, color: c, taper: 0, wob: 0.4 });
  })), o);
};
export const shelf = (x, y, w, h, colors, wood = '#2a1420') => form([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], wood, { w: 3, sketch: false }) + (() => {
  let out = '', cx = x + 4;
  while (cx < x + w - 8) { const bw = between(6, 14), bh = h * between(0.62, 0.9), c = colors[Math.floor(rand() * colors.length)]; out += form([[cx, y + h - 2], [cx, y + h - bh], [cx + bw, y + h - bh], [cx + bw, y + h - 2]], c, { w: 1.8, sketch: false }) + pen([[cx + 1, y + h - bh * 0.8], [cx + bw - 1, y + h - bh * 0.8]], { w: 1.4, color: '#e8c987', taper: 0 }); cx += bw + 1; }
  return out;
})();
export const birds = (n, [x1, y1, x2, y2], c = INK, s = 1) => list(n, () => at(pen('-14,-6 -7,-10 0,0 7,-10 14,-7', { w: 3.6, color: c, taper: 0.4 }), between(x1, x2), between(y1, y2), between(-14, 14), s * between(0.5, 1.2)));
/** Bare thorny branches that frame a picture from the side. */
export const bough = (x, y, angle, length, c = INK, w = 11) => {
  let out = '';
  const grow = (x, y, a, l, w, level) => {
    const p = vine(x, y, a, l, between(-1.6, 1.6), between(-5, 5), 1);
    out += pen(p, { w, color: c, taper: level ? 0.4 : 0.05, wob: 1 });
    if (level < 3) for (const [t, d] of [[0.35, -1], [0.62, 1], [0.86, -1]]) { const [bx, by, ba] = along(p, t); grow(bx, by, ba + d * between(24, 52), l * between(0.4, 0.62), w * 0.55, level + 1); }
  };
  grow(x, y, angle, length, w, 0);
  return out;
};
export const pillar = (x, y1, y2, w, c, high) => form([[x - w / 2, y2], [x - w * 0.45, y1], [x + w * 0.45, y1], [x + w / 2, y2]], c, { w: 4, sketch: false }) + list(4, (i, t) => pen([[x + w * (t * 0.62 - 0.31), y1 + 8], [x + w * (t * 0.68 - 0.34), y2]], { w: 2.6, color: i % 2 ? INK : high, o: 0.5, wob: 1 })) +
  [[y1, 1], [y2, -1]].map(([y, d]) => form([[x - w * 0.5, y + d * 14], [x - w * 0.74, y - d * 4], [x - w * 0.74, y - d * 14], [x + w * 0.74, y - d * 14], [x + w * 0.74, y - d * 4], [x + w * 0.5, y + d * 14]], c, { w: 4, sketch: false }) + pen([[x - w * 0.66, y - d * 9], [x + w * 0.66, y - d * 9]], { w: 2, color: high, o: 0.7 })).join('');
export const pine = (x, y, h, c, snow) => list(5, (i) => { const k = 1 - i * 0.17, b = y - h * i * 0.165, w = h * 0.23 * k; return form(`${x - w},${b}! ${x - w * 0.45},${b - h * 0.09} ${x},${b - h * 0.34}! ${x + w * 0.45},${b - h * 0.09} ${x + w},${b}! ${x + w * 0.4},${b - h * 0.03} ${x},${b + h * 0.015} ${x - w * 0.4},${b - h * 0.03}`, c, { w: 2.4, sketch: false }) + (snow ? pen(`${x - w * 0.86},${b - 2} ${x - w * 0.4},${b - h * 0.1} ${x - 2},${b - h * 0.3}`, { w: h * 0.022, color: snow, wob: 1 }) : ''); });
export const crystal = (x, y, w, h, turn, [low, mid, high]) => at(form(`${-w / 2},0! ${-w * 0.42},${-h * 0.76}! 0,${-h}! ${w * 0.46},${-h * 0.7}! ${w / 2},0!`, mid, { w: 3, sketch: false }) + `<path d="M0 0L${w * 0.06} ${-h * 0.72}L${w * 0.46} ${-h * 0.7}L${w / 2} 0Z" fill="${low}"/><path d="M${-w * 0.42} ${-h * 0.76}L0 ${-h}L${w * 0.06} ${-h * 0.72}Z" fill="${high}"/>` + pen([[w * 0.06, 0], [w * 0.06, -h * 0.72], [0, -h]], { w: 2, taper: 0 }) + pen([[-w * 0.3, -h * 0.12], [-w * 0.26, -h * 0.62]], { w: 2.4, color: high }), x, y, turn);
export const lamp = (x, y, h, light = '#ffd98a', c = INK) => glow(x, y - h, h * 0.55, light, 0.9) + pen([[x, y], [x, y - h + 24]], { w: 7, color: c, taper: 0 }) + pen([[x - 12, y], [x + 12, y]], { w: 9, color: c, taper: 0 }) + bead(x, y - h * 0.5, 5, BRASS) + pen(vine(x, y - h * 0.62, -50, 34, 2, 30), { w: 3, color: c }) + pen(vine(x, y - h * 0.62, -130, 34, -2, -30), { w: 3, color: c }) + form(`${x - 9},${y - h + 24}! ${x - 14},${y - h - 8}! ${x + 14},${y - h - 8}! ${x + 9},${y - h + 24}!`, light, { w: 3.4, sketch: false }) + form(`${x - 18},${y - h - 8}! ${x},${y - h - 30}! ${x + 18},${y - h - 8}!`, c, { w: 3, sketch: false }) + `<ellipse cx="${x}" cy="${y - h + 8}" rx="4" ry="8" fill="#fff"/>`;
/** A crooked old house. */
export const house = (x, y, w, h, c, light, lean = 0) => at(form(`${-w / 2},0! ${-w * 0.54},${-h * 0.6}! ${w * 0.5},${-h * 0.62}! ${w / 2},0!`, c, { w: 3, sketch: false }) + form(`${-w * 0.68},${-h * 0.56}! ${-w * 0.1},${-h}! ${w * 0.12},${-h * 0.97}! ${w * 0.66},${-h * 0.58}!`, c, { w: 3, sketch: false }) + form(`${w * 0.2},${-h * 0.8}! ${w * 0.2},${-h * 1.12}! ${w * 0.36},${-h * 1.12}! ${w * 0.36},${-h * 0.7}!`, c, { w: 3, sketch: false }) + (light ? [[-0.24, 0.36], [0.22, 0.4], [0, 0.76]].map(([dx, k], i) => `<path d="${path(arch(dx * w, -h * k + h * 0.1, w * (i > 1 ? 0.13 : 0.2), h * 0.17))}" fill="${light}"/>` + pen([[dx * w, -h * k + h * 0.1], [dx * w, -h * k - h * 0.06]], { w: 1.8, taper: 0 })).join('') : ''), x, y, lean);
/** An eye that looks out of the dark. */
export const watcher = (x, y, r, c = '#ffd9f0', look = 0, turn = 0) => at(glow(0, 0, r * 2, c, 0.5) + form(`${-r},0! ${-r * 0.3},${-r * 0.55} ${r * 0.4},${-r * 0.5} ${r},0! ${r * 0.3},${r * 0.5} ${-r * 0.4},${r * 0.48}`, c, { w: 2.4, sketch: false }) + `<circle cx="${look * r}" cy="0" r="${r * 0.3}" fill="${INK}"/><circle cx="${look * r - r * 0.1}" cy="${-r * 0.1}" r="${r * 0.08}" fill="#fff"/>`, x, y, turn);
export const wheat = (x, y, h, lean, [low, mid, high]) => { const p = vine(x, y, -90 + lean, h, 0, lean / 26, 1); return pen(p, { w: 3, color: low, taper: 0 }) + list(7, (i) => { const [lx, ly, la] = along(p, 0.62 + i * 0.055); return leaf(lx, ly, la + (i % 2 ? 26 : -26), h * 0.11, [low, mid, high]); }); };
/** A small lost soul. */
export const wisp = (x, y, s, c, turn = 0) => glow(x, y, 46 * s, c, 0.75) + at(form('0,-26 12,-20 15,-4 8,10 12,22 2,34! -2,20 -12,8 -14,-8 -10,-20', '#fff4fb', { w: 2.4, sketch: false }) + `<circle cx="-4" cy="-10" r="2.6" fill="${INK}"/><circle cx="5" cy="-10" r="2.6" fill="${INK}"/><ellipse cx="0" cy="0" rx="2.4" ry="3.6" fill="${INK}"/>`, x, y, turn, s);
export const sheet = (x, y, s, turn, c = '#fff3d2', shade = '#d9b87a') => at(form('-18,-24! 14,-28! 20,20! 4,26 -14,22!', c, { shade, hatch: false, w: 2.6, sketch: false }) + list(5, (i) => pen([[-12, -16 + i * 8], [between(4, 12), -17 + i * 8]], { w: 1.6, o: 0.6 })), x, y, turn, s);
export const planet = (x, y, r, [low, mid, high], ringed = false) => glow(x, y, r * 2, high, 0.4) + form(blob(x, y, r), mid, { shade: low, shadeBox: [x + r * 0.1, y - r, x + r, y + r], w: 3, sketch: false }) + pen([[x - r * 0.55, y - r * 0.2], [x - r * 0.2, y - r * 0.6]], { w: r * 0.16, color: high }) + (ringed ? pen(Array.from({ length: 30 }, (_, i) => { const a = (i / 29) * 5 - 0.9; return [x + Math.cos(a) * r * 1.8, y + Math.sin(a) * r * 0.5 - Math.cos(a) * r * 0.4]; }), { w: r * 0.16, color: high, taper: 0.05 }) : '');
const oval = (x, y, rx, ry, turn = 0, n = 60) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * 6.2832, c = Math.cos(rad(turn)), s = Math.sin(rad(turn)), [p, q] = [Math.cos(a) * rx, Math.sin(a) * ry]; return [x + p * c - q * s, y + p * s + q * c]; });
/** A thin hoop of metal, seen at a slant if ry is smaller than rx. */
export const hoop = (x, y, rx, ry, turn, w, colors = GOLD) => metal(oval(x, y, rx, ry, turn), w, colors, { taper: 0, edge: Math.min(4, w * 0.8) });
/** A sunburst of metal: long straight rays and short wavy ones between them. */
export const sunburst = (x, y, r1, r2, n, [low, mid, high] = GOLD) => list(n, (i) => {
  const a = (i * 360) / n, long = i % 2 === 0, len = long ? r2 : r1 + (r2 - r1) * 0.62, w = ((r1 * 6.2832) / n) * 0.36;
  const shape = long ? `${-w},${-r1}! 0,${-len}! ${w},${-r1}!` : `${-w},${-r1}! ${-w * 0.2},${-r1 - (len - r1) * 0.34} ${-w * 0.9},${-r1 - (len - r1) * 0.62} ${w * 0.5},${-len}! ${w * 0.5},${-r1 - (len - r1) * 0.6} ${w * 1.3},${-r1 - (len - r1) * 0.34} ${w},${-r1}!`;
  return at(form(shape, long ? mid : high, { shade: low, shadeBox: [0, -len, w * 1.6, -r1], hatch: false, w: 3, sketch: false }), x, y, a);
});
/** A wing that spreads to the left. */
export const wing = (x, y, s, [low, mid, high] = GOLD, turn = 0) => at([[0, 9, 150, 30, low], [1, 8, 108, 25, mid], [2, 6, 66, 20, high]].map(([row, n, len, wide, c]) => list(n, (i, t) => {
  const a = -14 + t * 88, k = len * (1 - t * 0.42), bx = -(130 - row * 22) * (1 - t) + 6, by = -92 * Math.sin((1 - t) * 1.75) + row * 13;
  return at(form(`0,${-wide * 0.3} ${-k * 0.55},${-wide * 0.5} ${-k},0! ${-k * 0.5},${wide * 0.42} 0,${wide * 0.3}`, c, { w: 2.8, sketch: false }) + pen([[-6, 0], [-k * 0.82, 0]], { w: 1.4, o: 0.55 }), bx, by, -a);
})).join('') + form('10,14 -40,-52 -104,-92 -140,-88 -120,-66 -72,-34 -28,22', high, { shade: mid, hatch: false, w: 3.4, sketch: false }), x, y, turn, s);
/** A mourning angel of stone. */
export const angel = (x, y, s, [low, mid, high]) => at(both(() => wing(-14, -150, 0.92, [low, mid, high], 16), 0) + form('-34,0! -30,-60 -22,-120 -14,-168 14,-168 22,-120 32,-60 36,0!', mid, { shade: low, shadeBox: [4, -170, 40, 0], w: 3.4 }) + list(4, (i) => pen([[-20 + i * 13, -6], [-10 + i * 7, -110]], { w: 2.4, o: 0.6 })) + form('-13,-166 -15,-190 0,-204 15,-190 13,-166 0,-156', high, { shade: mid, hatch: false, w: 3.4, sketch: false }) + pen('-22,-140 -4,-118 18,-138', { w: 8, color: high }) + pen('-22,-140 -4,-118 18,-138', { w: 2, o: 0.5 }) + form('-48,0! 48,0! 54,22! -54,22!', low, { w: 3.4, sketch: false }), x, y, 0, s);
export const laurel = (x, y, angle, size, colors = GOLD, dir = 1) => { const p = vine(x, y, angle, size, 1.2 * dir * (100 / size), 2.6 * dir * (100 / size), 1); return metal(p, size * 0.025, colors) + list(8, (i) => { const [lx, ly, la] = along(p, 0.1 + i * 0.115); return leaf(lx, ly, la - 38, size * 0.2, colors) + leaf(lx, ly, la + 38, size * 0.2, colors); }); };
export const peaks = (y, h, n, c, shade, snow) => { const pts = [[-20, y + 300]]; const tops = []; for (let i = 0; i <= n; i++) { const x = -20 + (i * 540) / n; pts.push([x - 270 / n, y + between(-6, 10)]); const t = [x, y - h * between(0.55, 1)]; tops.push(t); pts.push(t); } pts.push([540, y + 300]); return form(pts, c, { shade, shadeBox: null, w: 3.4, sketch: false }) + tops.map(([x, t]) => form([[x, t], [x + h * 0.16, t + h * 0.3], [x + h * 0.05, t + h * 0.22], [x - h * 0.02, t + h * 0.36], [x - h * 0.08, t + h * 0.2], [x - h * 0.15, t + h * 0.28]], snow, { w: 1.6, sketch: false })).join(''); };
export const quill = (x, y, s, turn, [low, mid, high]) => at(form('0,0! -20,-40 -24,-96 6,-150! 22,-96 16,-44', high, { shade: mid, hatch: false, w: 3, sketch: false }) + pen('2,34 0,0 4,-130', { w: 3, color: low }) + list(5, (i) => pen([[1, -24 - i * 20], [-14 + i, -40 - i * 20]], { w: 1.6, o: 0.5 })) + list(4, (i) => pen([[2, -30 - i * 22], [13 - i, -46 - i * 22]], { w: 1.6, o: 0.5 })), x, y, turn, s);
/** Tufts of reeds or grass. */
export const reeds = (x, y, h, n, c) => list(n, (i) => pen(vine(x + between(-26, 26), y, -90 + between(-14, 14), h * between(0.5, 1), 0, between(-2, 2)), { w: 4, color: c, taper: 0.5 }));
/** Links along a line, each s big. */
export const chain = (pts, s, colors = GOLD) => {
  const n = 40, line = [];
  for (let i = 0; i < pts.length - 1; i++) for (let j = 0; j < n; j++) { // a smooth curve through the points
    const [a, b, c, d] = [pts[i - 1] ?? pts[i], pts[i], pts[i + 1], pts[i + 2] ?? pts[i + 1]], t = j / n;
    line.push([0, 1].map((k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  const step = s * 2.5, out = [];
  let run = step;
  for (let i = 1; i < line.length; i++) {
    run += Math.hypot(line[i][0] - line[i - 1][0], line[i][1] - line[i - 1][1]);
    if (run < step) continue;
    run = 0;
    out.push([...line[i], (Math.atan2(line[i][1] - line[i - 1][1], line[i][0] - line[i - 1][0]) * 180) / Math.PI]);
  }
  return s < 5 ? out.map(([x, y]) => bead(x, y, s, colors)).join('') : out.map(([x, y, a], i) => (i % 2 ? at(metal([[-s * 1.5, 0], [s * 1.5, 0]], s * 0.7, colors), x, y, a) : hoop(x, y, s * 1.7, s * 1.05, a, s * 0.5, colors))).join('');
};
export const crescent = (x, y, r, turn, [low, mid, high] = SILVER) => at(form(`0,${-r}! ${-r * 0.86},${-r * 0.6} ${-r * 1.1},${r * 0.2} ${-r * 0.5},${r * 0.95} ${r * 0.4},${r}! ${-r * 0.3},${r * 0.46} ${-r * 0.42},${-r * 0.4}`, mid, { shade: low, shadeBox: [-r * 0.4, 0, r * 0.4, r], hatch: false, w: 3, sketch: false }) + pen([[-r * 0.72, -r * 0.4], [-r * 0.86, r * 0.1], [-r * 0.6, r * 0.6]], { w: r * 0.14, color: high }), x, y, turn);
export const diamond = (x, y, w, h, c, turn = 0) => at(form([[0, -h / 2], [w / 2, 0], [0, h / 2], [-w / 2, 0]], c, { w: 3, sketch: false, closed: true, corner: true }) + `<path d="M0 ${-h * 0.42}L${-w * 0.4} 0L0 0Z" fill="#fff" opacity=".5"/>`, x, y, turn);
/** The coloured part of an eye, with fine rays, a new pupil and a light. */
export const iris = (x, y, r, [low, mid, high]) => form(blob(x, y, r), mid, { w: r * 0.13, sketch: false }) + `<circle cx="${x}" cy="${y}" r="${r * 0.9}" fill="none" stroke="${low}" stroke-width="${r * 0.18}"/>` + list(20, (i) => at(pen([[0, -r * 0.42], [0, -r * between(0.7, 0.86)]], { w: r * 0.07, color: i % 2 ? low : high, taper: 0.4, wob: 0.3 }), x, y, i * 18)) + form(blob(x, y, r * 0.42), INK, { w: 1, sketch: false }) + `<circle cx="${x - r * 0.34}" cy="${y - r * 0.36}" r="${r * 0.2}" fill="#fff"/><circle cx="${x + r * 0.32}" cy="${y + r * 0.34}" r="${r * 0.09}" fill="#fff"/>`;

