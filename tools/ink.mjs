// A small pen-and-ink kit: turns rough point lists into wobbly brush lines,
// loose colour washes and scratchy hatching, as SVG.
// Points are written "x,y x,y"; add ! to a point for a sharp corner.
export const INK = '#0c0a0d';
let seed = 1;
export const reseed = (s) => { seed = s; };
export const rand = () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
export const between = (a, b) => a + rand() * (b - a);
/** Draws several things with the same wobble, so that they lie exactly on each other. */
export const together = (...draw) => {
  const start = seed;
  return draw.map((f) => { seed = start; return f(); }).join('');
};
const n = (v) => Math.round(v * 10) / 10;

function drift(amount) { // slow, smooth random walk along a line
  const f = [between(0.012, 0.03), between(0.04, 0.08)], p = [between(0, 6.3), between(0, 6.3)];
  return (d) => (Math.sin(d * f[0] + p[0]) * 0.7 + Math.sin(d * f[1] + p[1]) * 0.3) * amount;
}

export function points(src, closed = false) {
  if (typeof src !== 'string') return src;
  const raw = src.trim().split(/\s+/).map((s) => ({ c: s.endsWith('!'), p: s.replace('!', '').split(',').map(Number) }));
  const N = raw.length, out = [];
  const at = (i) => (closed ? raw[(i + N) % N] : raw[Math.max(0, Math.min(N - 1, i))]);
  for (let i = 0; i < (closed ? N : N - 1); i++) {
    const b = at(i), c = at(i + 1), a = b.c ? b : at(i - 1), d = c.c ? c : at(i + 2);
    const steps = Math.max(3, Math.ceil(Math.hypot(c.p[0] - b.p[0], c.p[1] - b.p[1]) / 5));
    for (let k = 0; k < steps; k++) {
      const t = k / steps, t2 = t * t, t3 = t2 * t;
      out.push([0, 1].map((j) => 0.5 * (2 * b.p[j] + (c.p[j] - a.p[j]) * t + (2 * a.p[j] - 5 * b.p[j] + 4 * c.p[j] - d.p[j]) * t2 + (3 * b.p[j] - a.p[j] - 3 * c.p[j] + d.p[j]) * t3)));
    }
  }
  out.push(closed ? out[0] : at(N - 1).p);
  return out;
}
const poly = (pts) => 'M' + pts.map((p) => `${n(p[0])} ${n(p[1])}`).join('L') + 'Z';

/** One brush stroke: swells, thins and tapers like a dip pen. */
export function pen(src, { w = 6, color = INK, wob = 1.6, taper = 0.18, o = 1, closed = false } = {}) {
  const pts = points(src, closed);
  if (pts.length < 2) return '';
  const len = [0];
  for (let i = 1; i < pts.length; i++) len.push(len[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const L = len.at(-1) || 1, dx = drift(wob), dy = drift(wob), dw = drift(0.42), left = [], right = [];
  pts.forEach((p, i) => {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
    const h = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / h, ny = (b[0] - a[0]) / h;
    const t = len[i] / L, end = taper ? Math.min(1, 0.18 + t / taper, 0.18 + (1 - t) / taper) : 1;
    const half = (w / 2) * (1 + dw(len[i])) * end, x = p[0] + dx(len[i]), y = p[1] + dy(len[i]);
    left.push([x + nx * half, y + ny * half]);
    right.push([x - nx * half, y - ny * half]);
  });
  return `<path d="${poly([...left, ...right.reverse()])}" fill="${color}" opacity="${o}"/>`;
}

let clip = 0;
/** Scratchy parallel strokes over a box, clipped to a shape. */
export function scratch(shape, [x1, y1, x2, y2], { angle = 60, gap = 9, w = 2.6, color = INK, cross = false, o = 0.8 } = {}) {
  const id = `c${++clip}`, a = (angle * Math.PI) / 180, cx = (x1 + x2) / 2, cy = (y1 + y2) / 2;
  const R = Math.hypot(x2 - x1, y2 - y1) / 2;
  let out = '';
  for (let k = -R; k < R; k += gap * between(0.7, 1.35)) {
    const px = cx - Math.sin(a) * k, py = cy + Math.cos(a) * k, pts = [];
    for (let s = -R; s <= R; s += 6) {
      const x = px + Math.cos(a) * s, y = py + Math.sin(a) * s;
      if (x >= x1 && x <= x2 && y >= y1 && y <= y2) pts.push([x, y]);
    }
    if (pts.length < 3) continue;
    const cut = Math.floor(pts.length * between(0, 0.22)), cut2 = Math.floor(pts.length * between(0, 0.3));
    out += pen(pts.slice(cut, pts.length - cut2), { w: w * between(0.7, 1.3), color, wob: 1.8, taper: 0.45 });
  }
  if (cross) out += scratch(null, [x1, y1, x2, y2], { angle: angle + 62, gap: gap * 1.4, w, color, o: 1 });
  if (!shape) return out;
  return `<clipPath id="${id}"><path d="${poly(points(shape, true))}"/></clipPath><g clip-path="url(#${id})" opacity="${o}">${out}</g>`;
}

/** A filled form: loose wash, optional shadow side, then ink outline. */
export function form(src, fill, { w = 6, shade = null, shadeBox = null, hatch = true, angle = 60, sketch = true, off = 2.5, gap = 9, cross = false } = {}) {
  const pts = points(src, true);
  const xs = pts.map((p) => p[0]), ys = pts.map((p) => p[1]);
  const box = [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
  let out = `<path d="${poly(pts)}" fill="${fill}"/>`;
  const sb = shadeBox ?? [box[0] + (box[2] - box[0]) * 0.6, box[1], box[2], box[3]];
  if (shade) {
    const id = `c${++clip}`, [a, b, c, d] = sb;
    out += `<clipPath id="${id}"><path d="${poly(pts)}"/></clipPath><g clip-path="url(#${id})"><path d="${poly(points(`${a + 8},${b - 20}! ${a - 6},${(b * 2 + d) / 3} ${a + 10},${(b + d * 2) / 3} ${a - 4},${d + 20}! ${c + 20},${d + 20}! ${c + 20},${b - 20}!`, true))}" fill="${shade}"/></g>`;
  }
  if (hatch && shade) out += scratch(pts, [sb[0] + 6, sb[1], sb[2], sb[3]], { angle, gap, cross });
  out += pen(pts, { w, closed: true, taper: 0 });
  if (sketch) out += pen(pts.map(([x, y]) => [x + off * 0.7, y - off * 0.5]), { w: 1.5, wob: 3, closed: true, taper: 0, o: 0.65 });
  return out;
}

export const blob = (x, y, rx, ry = rx, a = 0) => {
  const p = [], c = Math.cos(a), s = Math.sin(a), k = drift(0.05);
  for (let i = 0; i < 28; i++) { const t = (i / 28) * 6.2832, r = 1 + k(i * 12); p.push([x + Math.cos(t) * rx * r * c - Math.sin(t) * ry * r * s, y + Math.cos(t) * rx * r * s + Math.sin(t) * ry * r * c]); }
  return [...p, p[0]];
};
export const spiral = (x, y, r, turns = 2, start = 0, dir = 1) => {
  const p = [];
  for (let i = 0; i <= turns * 26; i++) { const t = i / (turns * 26), a = start + dir * t * turns * 6.2832; p.push([x + Math.cos(a) * r * (1 - t * 0.94), y + Math.sin(a) * r * (1 - t * 0.94)]); }
  return p;
};
/** Big hollow gothic eye with a tiny pupil and tired lines beneath. */
export function eye(x, y, r, { white = '#efe6d2', px = 0, py = 0, pupil = 0.2, squash = 1.08, bags = true, ring = '#3a3038' } = {}) {
  return `<path d="${poly(blob(x, y, r * 1.3, r * 1.36))}" fill="${ring}" opacity=".75"/>` + form(blob(x, y, r, r * squash), white, { w: 5, sketch: true }) +
    `<path d="${poly(blob(x + px, y + py, r * pupil, r * pupil * 1.1))}" fill="${INK}"/>` +
    (bags ? pen(`${x - r * 0.9},${y + r * 1.25} ${x},${y + r * 1.62} ${x + r * 0.9},${y + r * 1.2}`, { w: 3 }) + pen(`${x - r * 0.5},${y + r * 1.62} ${x + r * 0.1},${y + r * 1.86} ${x + r * 0.6},${y + r * 1.6}`, { w: 2 }) : '');
}
export const stitches = (x1, y1, x2, y2, count, len = 14, w = 3.5) => {
  let out = pen(`${x1},${y1} ${(x1 + x2) / 2 + between(-3, 3)},${(y1 + y2) / 2 + 4} ${x2},${y2}`, { w: w * 0.9 });
  const a = Math.atan2(y2 - y1, x2 - x1) + Math.PI / 2;
  for (let i = 0; i < count; i++) { const t = (i + 0.6) / (count + 0.2), x = x1 + (x2 - x1) * t, y = y1 + (y2 - y1) * t + 4 * Math.sin(t * 3.14), q = a + between(-0.25, 0.25), l = len * between(0.4, 0.62); out += pen(`${x - Math.cos(q) * l},${y - Math.sin(q) * l} ${x},${y} ${x + Math.cos(q) * l},${y + Math.sin(q) * l}`, { w }); }
  return out;
};

// ---------- scenery ----------
export function tree(x, y, len, lean = 0, color = INK) {
  let out = '';
  const grow = (x, y, a, l, w, level) => {
    const bend = between(-0.5, 0.5), x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
    const mx = (x + x2) / 2 + Math.cos(a + 1.57) * l * bend * 0.35, my = (y + y2) / 2 + Math.sin(a + 1.57) * l * bend * 0.35;
    out += pen(`${x},${y} ${mx},${my} ${x2},${y2}`, { w, color, taper: level ? 0.05 : 0, wob: 2 });
    if (level > 3) { if (rand() > 0.5) { const d = rand() > 0.5 ? 1 : -1, r = between(5, 10); out += pen(spiral(x2 + Math.cos(a + 1.57 * d) * r, y2 + Math.sin(a + 1.57 * d) * r, r, 1.4, a - 1.57 * d, d), { w: w * 0.6, color, taper: 0.3 }); } return; }
    const kids = level < 1 ? 3 : 2;
    for (let i = 0; i < kids; i++) grow(x2, y2, a + (i - (kids - 1) / 2) * between(0.6, 1) + between(-0.2, 0.2), l * between(0.58, 0.8), w * 0.6, level + 1);
  };
  grow(x, y, -1.5708 + lean, len, len * 0.2, 0);
  return out;
}
export const grave = (x, y, s, lean, fill, shade) => `<g transform="translate(${x} ${y}) rotate(${lean}) scale(${s})">` + form('-26,10! -28,-50 -18,-82 0,-90 20,-82 28,-48 27,10!', fill, { shade, w: 5 }) + pen('0,-70 1,-38', { w: 5 }) + pen('-12,-58 13,-60', { w: 5 }) + '</g>';
/** A tall crooked hill whose top curls over. */
export const curlHill = (x, y, s, fill, shade, flip = 1) => `<g transform="translate(${x} ${y}) scale(${s * flip} ${s})">` + form('-170,20! -110,-40 -60,-120 -30,-210 20,-262 72,-250 88,-206 62,-180 36,-196 44,-218 26,-216 20,-170 50,-90 110,-30 180,20!', fill, { shade, shadeBox: [10, -260, 190, 20], w: 6 }) + '</g>';
export function sky(w, h, top, low, { moon = null, hatch = '#000', o = 0.32 } = {}) {
  let out = `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="1" stop-color="${low}"/></linearGradient><rect width="${w}" height="${h}" fill="url(#sky)"/>`;
  if (moon) { const [x, y, r, c] = moon; out += `<path d="${poly(blob(x, y, r * 1.28))}" fill="${c}" opacity=".22"/>` + form(blob(x, y, r), c, { w: 5 }) + pen(spiral(x - r * 0.3, y - r * 0.2, r * 0.28, 1.6), { w: 3, o: 0.5 }) + pen(spiral(x + r * 0.36, y + r * 0.36, r * 0.18, 1.4), { w: 3, o: 0.5 }); }
  return out + `<g opacity="${o}">` + scratch(null, [-10, -10, w + 10, h * 0.42], { angle: 14, gap: 13, w: 3, color: hatch }) + scratch(null, [-10, -10, w * 0.4, h * 0.6], { angle: 74, gap: 16, w: 3, color: hatch }) + '</g>';
}
export const ground = (w, h, y, fill, shade) => form(`-30,${y + 10}! ${w * 0.2},${y - 12} ${w * 0.45},${y + 8} ${w * 0.75},${y - 14} ${w + 30},${y + 6}! ${w + 30},${h + 40}! -30,${h + 40}!`, fill, { shade, shadeBox: [0, y + 26, w + 30, h + 40], angle: 8, gap: 12 });

// ---------- print ----------
// Watercolour mottling and slightly rough edges, baked into the picture.
/** Wobbly edges, stains and grain. The rarer a card, the finer its paper. */
const onPaper = (wobble, stain, grain) => `<filter id="paper" x="-5%" y="-5%" width="110%" height="110%" color-interpolation-filters="sRGB">
<feTurbulence type="fractalNoise" baseFrequency=".055" numOctaves="2" seed="4" result="wob"/><feDisplacementMap in="SourceGraphic" in2="wob" scale="${wobble}" xChannelSelector="R" yChannelSelector="G" result="art"/>
<feTurbulence type="fractalNoise" baseFrequency=".014 .02" numOctaves="4" seed="9"/><feColorMatrix values="0 0 0 0 .1  0 0 0 0 .06  0 0 0 0 .1  0 0 0 ${stain}" result="wash"/><feComposite in="wash" in2="art" operator="in" result="wash2"/>
<feTurbulence type="fractalNoise" baseFrequency=".5" numOctaves="2" seed="2"/><feColorMatrix values="0 0 0 0 1  0 0 0 0 .95  0 0 0 0 .85  0 0 0 ${grain}"/><feComposite in2="art" operator="in" result="grain"/>
<feMerge><feMergeNode in="art"/><feMergeNode in="wash2"/><feMergeNode in="grain"/></feMerge></filter>`;
export const paper = onPaper(4.5, '1.5 -.72', '1 -.6');
export const finePaper = onPaper(3.4, '.62 -.27', '.8 -.5');
