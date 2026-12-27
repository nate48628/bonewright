// Draws the placeholder card art as plain SVG files in art/.
// This is NOT a build step: the game only ever loads the finished files.
// To use your own art, replace a file in art/ (or point data/cards.js at a new
// SVG, PNG or WebP) and never run this script again for that card.
//
//   node tools/make-art.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const OUT = fileURLToPath(new URL('../art/', import.meta.url));
mkdirSync(OUT, { recursive: true });

// ---------- helpers ----------
const rng = (seed) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const n = (v) => Math.round(v * 10) / 10;
const INK = '#07090b';
const path = (d, fill, extra = '') => `<path d="${d}" fill="${fill}" ${extra}/>`;
const line = (d, stroke, w, extra = '') =>
  `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${extra}/>`;
const inked = (d, fill, w = 7) => path(d, fill, `stroke="${INK}" stroke-width="${w}" stroke-linejoin="round"`);
const poly = (pts) => 'M' + pts.map(([x, y]) => `${n(x)} ${n(y)}`).join('L') + 'Z';
const mirror = (inner, w = 500) => `${inner}<g transform="matrix(-1 0 0 1 ${w} 0)">${inner}</g>`;
const circle = (x, y, r, fill, extra = '') => `<circle cx="${n(x)}" cy="${n(y)}" r="${n(r)}" fill="${fill}" ${extra}/>`;
const radial = (id, stops, attrs = '') =>
  `<radialGradient id="${id}" ${attrs}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`;
const linear = (id, stops, attrs = 'x1="0" y1="0" x2="0" y2="1"') =>
  `<linearGradient id="${id}" ${attrs}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`;
// Engraving lines, used wherever a shape turns away from the light.
const hatch = (id, color, gap = 9, w = 3, angle = 38) =>
  `<pattern id="${id}" width="${gap}" height="${gap}" patternUnits="userSpaceOnUse" patternTransform="rotate(${angle})"><rect width="${gap}" height="${w}" fill="${color}"/></pattern>`;
const svg = (w, h, defs, body) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}"><defs>${defs}</defs>${body}</svg>\n`;
const save = (name, w, h, defs, body) => writeFileSync(OUT + name + '.svg', svg(w, h, defs, body));

// ---------- scenery ----------
function crags(r, w, h, base, height, step, fill) {
  const pts = [[0, h]];
  for (let x = 0; x <= w + step; x += step * (0.6 + r() * 0.6)) pts.push([x, base - r() * height]);
  pts.push([w, h]);
  return path(poly(pts), fill);
}
function tree(r, x, y, len, fill) {
  let out = '';
  const grow = (x, y, a, l, w) => {
    const x2 = x + Math.cos(a) * l, y2 = y + Math.sin(a) * l;
    out += line(`M${n(x)} ${n(y)}L${n(x2)} ${n(y2)}`, fill, n(w));
    if (w < 2.2) return;
    const kids = r() > 0.35 ? 2 : 3;
    for (let i = 0; i < kids; i++) grow(x2, y2, a + (r() - 0.5) * 1.7, l * (0.62 + r() * 0.2), w * 0.62);
  };
  grow(x, y, -Math.PI / 2 + (r() - 0.5) * 0.25, len, len * 0.17);
  return out;
}
const rays = (cx, cy, count, r1, r2, fill, spread = 0.35, seed = 1) => {
  const r = rng(seed);
  let d = '';
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2, s = (Math.PI / count) * spread, R = r2 * (0.72 + r() * 0.28);
    d += poly([[cx + Math.cos(a - s) * r1, cy + Math.sin(a - s) * r1], [cx + Math.cos(a) * R, cy + Math.sin(a) * R], [cx + Math.cos(a + s) * r1, cy + Math.sin(a + s) * r1]]);
  }
  return path(d, fill);
};

// =====================================================================
// COMMON
// =====================================================================
{
  const r = rng(11);
  save('ashen-hood-bg', 500, 500, linear('s', [[0, '#5d5a54'], [1, '#8b867b']]) + hatch('h', '#4c4943', 12, 2, 0),
    `<rect width="500" height="500" fill="url(#s)"/><rect width="500" height="260" fill="url(#h)" opacity=".5"/>` +
    crags(r, 500, 500, 330, 60, 60, '#5b5750') + tree(r, 70, 440, 95, '#3d3a35') + tree(r, 435, 450, 80, '#3d3a35') +
    crags(r, 500, 500, 455, 22, 50, '#34312d'));
  const half = 'M250 42C330 46 396 128 398 246C400 330 426 400 470 500L250 500Z';
  save('ashen-hood', 500, 500, hatch('h', '#2f2c28', 9, 3.4),
    mirror(inked(half, '#6f6a60') + path('M330 88C384 130 398 200 398 246C400 330 426 400 470 500L372 500C350 420 372 330 352 250C344 190 344 130 330 88Z', 'url(#h)')) +
    path('M247 40h6V500h-6Z', '#6f6a60') +
    inked('M250 128C318 136 344 206 330 292C322 342 288 384 250 398C212 384 178 342 170 292C156 206 182 136 250 128Z', '#121110', 9) +
    mirror(line('M250 122C326 130 356 206 340 296', '#a29b8c', 6) + line('M300 72C340 100 366 160 370 226', '#8f897c', 4) +
      line('M362 330C366 400 384 450 404 494', '#3b3833', 6) + line('M318 388C326 430 330 470 332 498', '#3b3833', 6) +
      path('M272 250L314 236C312 254 296 266 276 262Z', '#d9d0b8')) +
    line('M226 330C240 338 260 338 274 330', '#37332e', 5) + circle(250, 424, 22, '#8f897c', `stroke="${INK}" stroke-width="7"`) + circle(250, 424, 8, '#2f2c28'));
}
{
  const r = rng(23);
  save('rusted-cleave-bg', 500, 500, linear('s', [[0, '#8a8174'], [1, '#625a50']]) + hatch('h', '#544c43', 14, 2.5, 90),
    `<rect width="500" height="500" fill="url(#s)"/><rect width="500" height="500" fill="url(#h)" opacity=".45"/>` +
    line('M0 380L500 340M0 170L500 120', '#4b443c', 7) + path('M90 0L108 0L104 96L92 96Z M396 0L414 0L412 70L398 70Z', '#37322c') +
    line('M98 96C98 128 128 128 124 104', '#37322c', 9) + line('M405 70C405 102 435 102 431 78', '#37322c', 9));
  save('rusted-cleave', 500, 500, hatch('h', '#3a332d', 9, 3.4, 20) + hatch('k', '#7a4a30', 11, 5, -30),
    `<g transform="rotate(38 250 250)">` +
    inked('M160 22L322 30C346 90 344 190 316 292L172 292L178 214L164 200L176 178L168 120Z', '#8c887f', 9) +
    path('M282 32L322 34C340 90 340 186 314 288L282 288C304 200 304 110 282 32Z', '#c6c0b1') +
    path('M166 40L214 40L206 286L178 286L184 210L170 200L182 178L174 120Z', 'url(#h)') +
    path('M206 210C240 196 262 232 250 262C236 286 204 280 206 210Z M226 84C250 80 262 104 246 120C228 130 214 106 226 84Z', 'url(#k)') +
    circle(204, 66, 13, INK) + inked('M206 290L286 290L280 324L212 324Z', '#5a534a', 8) +
    inked('M222 324L270 324L276 474C262 490 230 490 216 474Z', '#4a3a2e', 8) +
    line('M222 350L272 338M221 378L273 366M220 406L274 394M219 434L275 422M218 462L275 450', '#8a705a', 6) + `</g>` +
    line('M58 330C110 420 190 462 300 462', '#d5ccb8', 7, 'opacity=".55"') + line('M96 318C140 388 200 424 270 432', '#d5ccb8', 4, 'opacity=".4"'));
}
// =====================================================================
// UNCOMMON
// =====================================================================
{
  const r = rng(31);
  save('bronze-grasp-bg', 500, 500, linear('s', [[0, '#0f2b26'], [0.65, '#2f6a55'], [1, '#143a30']]) + radial('m', [[0, '#c9d9a0', 0.75], [1, '#c9d9a0', 0]]),
    `<rect width="500" height="500" fill="url(#s)"/><rect width="500" height="500" fill="url(#m)"/>` +
    [[20, 150], [360, 130], [190, 120]].map(([x, w], i) => path(`M${x} 500V${230 + i * 20}C${x} ${150 + i * 20} ${x + w} ${150 + i * 20} ${x + w} ${230 + i * 20}V500H${x + w - 26}V${250 + i * 20}C${x + w - 26} ${190 + i * 20} ${x + 26} ${190 + i * 20} ${x + 26} ${250 + i * 20}V500Z`, i === 2 ? '#1d4a3d' : '#0d2621')).join('') +
    crags(r, 500, 500, 450, 40, 40, '#081a16'));
  const finger = (x, y, w) => inked(`M${x} ${y + 26}C${x} ${y} ${x + w} ${y} ${x + w} ${y + 26}V${y + 62}H${x}Z`, '#d0954a', 6) + inked(`M${x - 1} ${y + 60}H${x + w + 1}V${y + 116}H${x - 1}Z`, '#a9702f', 6) + line(`M${x + 9} ${y + 28}V${y + 50}M${x + 9} ${y + 72}V${y + 104}`, '#f4cf86', 5);
  save('bronze-grasp', 500, 500, hatch('h', '#4a2c12', 9, 3.4) + linear('b', [[0, '#e0a95a'], [1, '#8b5a26']]),
    inked('M174 292L336 292L384 500L122 500Z', 'url(#b)', 9) + path('M286 292L336 292L384 500L312 500Z', 'url(#h)') +
    inked('M150 372C210 398 300 398 356 372L366 410C300 440 200 440 140 410Z', '#d0954a', 7) +
    inked('M132 448C200 474 308 474 374 448L384 488C306 512 196 512 122 488Z', '#d0954a', 7) +
    [170, 212, 254, 296, 334].map((x) => circle(x, 402 + Math.sin((x - 170) / 52) * 9, 6, '#2f6a55')).join('') +
    inked('M158 176L350 168C362 220 356 270 338 306L172 306C152 270 148 220 158 176Z', '#a9702f', 9) + path('M290 172L350 168C362 220 356 270 338 306L300 306C318 260 316 210 290 172Z', 'url(#h)') +
    finger(160, 66, 44) + finger(207, 48, 46) + finger(256, 50, 46) + finger(305, 72, 42) +
    inked('M150 236C130 204 146 176 176 186L286 204C312 212 308 250 282 250L214 252C190 276 164 266 150 236Z', '#d0954a', 8) + line('M170 206L276 222', '#f4cf86', 6) +
    path('M206 268L250 256L294 268L250 300Z', '#5fc29a', `stroke="${INK}" stroke-width="6"`) + path('M250 256L294 268L250 278Z', '#b9f0cf'));
}
{
  const r = rng(47);
  let reeds = '';
  for (let i = 0; i < 26; i++) { const x = r() * 500, h = 90 + r() * 170, b = (r() - 0.5) * 60; reeds += line(`M${n(x)} 500Q${n(x)} ${n(500 - h * 0.6)} ${n(x + b)} ${n(500 - h)}`, '#0a201a', n(4 + r() * 5)); }
  save('bog-venom-bg', 500, 500, linear('s', [[0, '#12302b'], [0.7, '#3f7d5c'], [1, '#1a4436']]) + radial('m', [[0, '#dff0a8', 0.6], [1, '#dff0a8', 0]]),
    `<rect width="500" height="500" fill="url(#s)"/>` + circle(360, 130, 62, '#cfe0a4') + circle(338, 118, 60, '#24584a') + crags(r, 500, 500, 340, 50, 70, '#1c4a3b') + `<rect y="120" width="500" height="380" fill="url(#m)"/>` + reeds);
  save('bog-venom', 500, 500, hatch('h', '#0e3527', 10, 3.6) + linear('l', [[0, '#c9f27a'], [1, '#3f9a4e']]),
    line('M250 62C230 34 286 26 262 2M226 70C196 50 226 30 204 12', '#a9e07a', 9, 'opacity=".6"') +
    inked('M206 74H294V112H206Z', '#7a5a38', 8) + inked('M196 106H304V136H196Z', '#cda25a', 8) +
    inked('M216 134H284V206C364 232 408 300 396 372C384 446 322 484 250 484C178 484 116 446 104 372C92 300 136 232 216 206Z', '#1d4a3c', 10) +
    path('M122 326C170 306 210 346 262 326C310 308 346 316 380 326C392 404 336 470 250 470C164 470 108 404 122 326Z', 'url(#l)') +
    path('M330 316C350 314 366 320 380 326C392 404 336 470 250 470C320 440 346 390 330 316Z', 'url(#h)') +
    [[180, 372, 13], [208, 432, 9], [306, 360, 9], [168, 414, 7], [300, 440, 12]].map(([x, y, q]) => circle(x, y, q, 'none', 'stroke="#eaffb0" stroke-width="5"')).join('') +
    line('M136 300C150 262 180 240 212 230', '#d8f5d0', 9, 'opacity=".75"') +
    inked('M250 346C284 346 302 370 298 396C296 410 286 414 284 424V440H216V424C214 414 204 410 202 396C198 370 216 346 250 346Z', '#eadfc0', 7) +
    circle(233, 394, 11, INK) + circle(267, 394, 11, INK) + path('M250 404L257 418H243Z', INK) + line('M238 428V440M250 428V440M262 428V440', INK, 4) +
    line('M212 150C170 160 160 196 176 214', '#cda25a', 6) + inked('M166 208L188 204L184 240L168 238Z', '#cda25a', 5));
}
// =====================================================================
// RARE
// =====================================================================
{
  const r = rng(53);
  const bolt = (x, y, seed) => { const q = rng(seed); let d = `M${x} ${y}`; for (let i = 0; i < 9; i++) { x += (q() - 0.5) * 70; y += 34; d += `L${n(x)} ${n(y)}`; } return d; };
  save('stormglass-greaves-bg', 500, 500, linear('s', [[0, '#0b1a38'], [0.6, '#285a9c'], [1, '#0f274d']]) + radial('m', [[0, '#bfe6ff', 0.6], [1, '#bfe6ff', 0]]),
    `<rect width="500" height="500" fill="url(#s)"/><rect y="60" width="500" height="380" fill="url(#m)"/>` +
    [0, 1, 2, 3, 4].map((i) => path(`M${-60 + i * 110} ${70 + (i % 2) * 34}c30-60 120-60 150 0c40 0 50 50 10 56h-170c-40-6-30-56 10-56Z`, i % 2 ? '#0d2246' : '#16356a')).join('') +
    line(bolt(110, 110, 4), '#dff4ff', 6) + line(bolt(400, 120, 9), '#dff4ff', 5) + line(bolt(330, 110, 21), '#8fc8ff', 3) + crags(r, 500, 500, 440, 90, 44, '#081630'));
  const leg = inked('M286 128L392 120C408 190 404 270 384 356L300 356C280 280 276 200 286 128Z', 'url(#g)', 9) +
    path('M346 124L392 120C408 190 404 270 384 356L346 356Z', 'url(#h)') + path('M338 130L350 130L346 350L334 350Z', '#e8f8ff') +
    line('M300 170L322 214L306 240L324 300', '#f2fbff', 5) + line('M372 160L360 210L380 250L366 310', '#a9dcff', 4) +
    inked('M340 24L404 84L386 140L294 144L280 88Z', '#7db9ef', 9) + path('M340 24L404 84L342 96Z', '#d9f1ff') + path('M342 96L404 84L386 140L342 142Z', '#2f66a8') + path('M340 58L356 86L341 112L326 87Z', '#f6fdff') +
    inked('M294 346L390 346L396 392L290 392Z', '#4d8ad0', 8) + inked('M288 388L398 388C440 408 474 440 478 470L280 470Z', 'url(#g)', 9) + line('M318 394L324 466M356 394L376 466M392 400L428 466', INK, 5) + line('M300 402L302 456', '#e8f8ff', 6);
  save('stormglass-greaves', 500, 500, linear('g', [[0, '#8cc6f7'], [1, '#2b5fa6']]) + hatch('h', '#12315f', 9, 3.4), mirror(leg));
}
{
  const r = rng(61);
  save('winters-needle-bg', 500, 500, linear('s', [[0, '#081c3c'], [0.55, '#3f7fc0'], [1, '#bfe3f7']]) + radial('m', [[0, '#e8f8ff', 0.8], [1, '#e8f8ff', 0]]),
    `<rect width="500" height="500" fill="url(#s)"/><rect width="500" height="500" fill="url(#m)" opacity=".6"/>` +
    crags(r, 500, 500, 330, 170, 80, '#2c62a0') + crags(r, 500, 500, 410, 120, 60, '#17407a') + crags(r, 500, 500, 480, 60, 40, '#0b2347') +
    Array.from({ length: 34 }, () => circle(r() * 500, r() * 460, 1.5 + r() * 3.5, '#eaf8ff')).join(''));
  const shard = (x, y, a, s) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">` + inked('M0-46L20-8L8 46L-14 30L-20-10Z', '#6fb2ea', 7) + path('M0-46L20-8L2 0Z', '#e9f8ff') + path('M2 0L20-8L8 46Z', '#2e6db4') + '</g>';
  save('winters-needle', 500, 500, linear('g', [[0, '#eafaff'], [1, '#5fa6e4']]),
    `<g transform="rotate(40 250 250)">` +
    inked('M250-46L306 96L288 206L250 236L212 206L194 96Z', 'url(#g)', 10) + path('M250-46L306 96L250 118Z', '#ffffff') + path('M250 118L306 96L288 206L250 236Z', '#3676bf') + path('M250 118L194 96L212 206L250 236Z', '#9fd3f7') + line('M250-30V228', '#eafaff', 4) +
    inked('M196 206L122 158L176 250L224 262Z', '#7dbcf0', 8) + inked('M304 206L378 158L324 250L276 262Z', '#3676bf', 8) + path('M196 206L122 158L190 232Z', '#e9f8ff') +
    inked('M222 232H278L286 268L250 288L214 268Z', '#dff4ff', 8) +
    inked('M236 280H264L260 512L250 548L240 512Z', '#4d8ad0', 8) + line('M242 300L258 316M241 336L259 352M241 372L259 388M242 408L258 424', '#dff4ff', 6) + `</g>` +
    shard(110, 150, -30, 0.9) + shard(88, 300, 20, 0.6) + shard(392, 340, 40, 0.95) + shard(330, 424, -15, 0.6) + shard(196, 70, 12, 0.5));
}
// =====================================================================
// EPIC  (subjects are drawn to burst out of the frame)
// =====================================================================
{
  let win = '';
  for (let i = 0; i < 12; i++) win += `<g transform="rotate(${i * 30} 250 210)">` + path('M250 190C222 130 226 80 250 46C274 80 278 130 250 190Z', i % 2 ? '#a02bb0' : '#5c2bc0', 'stroke="#12061f" stroke-width="8"') + circle(250, 26, 11, '#e85fd0') + '</g>';
  save('candle-choir-bg', 500, 500, radial('s', [[0, '#7a2fb8'], [0.6, '#35145f'], [1, '#12061f']]) + radial('m', [[0, '#ff9af0', 0.7], [1, '#ff9af0', 0]]),
    `<rect width="500" height="500" fill="url(#s)"/>` + circle(250, 210, 206, '#1b0a30') + win + circle(250, 210, 200, 'none', 'stroke="#c86be8" stroke-width="6"') + circle(250, 210, 44, '#f0a0f0') + `<rect width="500" height="460" fill="url(#m)" opacity=".7"/>` +
    mirror(path('M0 500V60C50 90 76 160 76 260V500Z', '#0d0418') + line('M76 500V260C76 160 50 90 0 60', '#4a1f74', 6)));
  let ribs = '';
  for (let i = 0; i < 6; i++) {
    const y = 176 + i * 42, w = 128 + Math.sin((i + 0.6) / 6.4 * Math.PI) * 42 - i * 5, d = `M256 ${y}C${n(250 + w * 0.55)} ${y - 34} ${n(250 + w)} ${y - 8} ${n(250 + w)} ${y + 34}C${n(250 + w)} ${y + 66} ${n(250 + w * 0.7)} ${y + 82} ${n(250 + w * 0.3)} ${y + 78}`;
    ribs += line(d, INK, 30) + line(d, '#cbb8d6', 18) + line(d, '#fff3fb', 6, 'transform="translate(-1 -4)"');
  }
  const candle = (x, y, h) => path(`M${x} ${y - h - 78}C${x + 26} ${y - h - 38} ${x + 20} ${y - h - 6} ${x} ${y - h - 4}C${x - 20} ${y - h - 6} ${x - 26} ${y - h - 38} ${x} ${y - h - 78}Z`, '#ff5fd2') + path(`M${x} ${y - h - 50}C${x + 13} ${y - h - 26} ${x + 9} ${y - h - 8} ${x} ${y - h - 7}C${x - 9} ${y - h - 8} ${x - 13} ${y - h - 26} ${x} ${y - h - 50}Z`, '#fff1c9') +
    inked(`M${x - 15} ${y - h}H${x + 15}V${y}H${x - 15}Z`, '#eadcf0', 6) + line(`M${x - 8} ${y - h + 4}V${y - h + 26}M${x + 6} ${y - h + 4}V${y - h + 14}`, '#a784bf', 6);
  save('candle-choir', 500, 500, radial('f', [[0, '#fff6d8'], [0.35, '#ff7fdc'], [1, '#8a1fd0', 0]]) + linear('sp', [[0, '#fff3fb'], [1, '#8d74a4']]),
    '<g transform="translate(20 46) scale(.92)">' + circle(250, 300, 170, 'url(#f)') + path('M250 214C290 240 326 280 306 334C294 372 268 388 250 396C232 388 206 372 194 334C174 280 210 240 250 214Z', '#ff4fc8') + path('M250 258C274 278 290 306 278 336C270 356 258 364 250 368C242 364 230 356 222 336C210 306 226 278 250 258Z', '#fff1c9') +
    mirror(ribs) +
    Array.from({ length: 9 }, (_, i) => inked(`M${232 + i * 0.8} ${150 + i * 38}H${268 - i * 0.8}L${274 - i} ${180 + i * 38}H${226 + i}Z`, 'url(#sp)', 6)).join('') +
    mirror(line('M258 156C310 118 360 130 412 112', INK, 34) + line('M258 156C310 118 360 130 412 112', '#e2cfea', 21) + line('M262 150C312 113 360 124 410 106', '#ffffff', 6) + inked('M404 84C446 80 470 112 456 150C440 176 404 168 396 136Z', '#bfa6cf', 8) + candle(320, 118, 44) + candle(366, 116, 70) + candle(424, 92, 34)) +
    inked('M222 154L236 108H264L278 154Z', '#e2cfea', 7) + candle(250, 110, 30) + '</g>');
}
{
  const r = rng(71);
  save('raven-eclipse-bg', 500, 500, linear('s', [[0, '#1a0733'], [0.6, '#7b2a9e'], [1, '#e0579c']]) + radial('c', [[0.5, '#fff0c4'], [0.62, '#ff86d0', 0.85], [1, '#a02bd0', 0]]),
    `<rect width="500" height="500" fill="url(#s)"/>` + rays(250, 210, 30, 120, 400, '#ff9fe0', 0.3, 5).replace('/>', ' opacity=".3"/>') + circle(250, 210, 236, 'url(#c)') + circle(250, 210, 122, '#0e0318') +
    crags(r, 500, 500, 440, 70, 46, '#2a0c46') + tree(r, 50, 490, 90, '#0e0318') + tree(r, 452, 494, 100, '#0e0318') + crags(r, 500, 500, 484, 26, 40, '#0e0318'));
  let wing = '';
  const fan = (cnt, a0, a1, l0, l1, w, fill, edge, ox, oy) => {
    for (let i = 0; i < cnt; i++) {
      const t = i / (cnt - 1), a = a0 + (a1 - a0) * t, L = l0 + (l1 - l0) * Math.sin(t * Math.PI * 0.8 + 0.25);
      wing += `<g transform="translate(${n(ox + t * 10)} ${n(oy + t * 34)}) rotate(${n(a)})">` + path(`M0 ${-w}C${n(L * 0.5)} ${-w * 1.2} ${n(L * 0.9)} ${-w * 0.7} ${n(L)} 0C${n(L * 0.85)} ${w * 0.8} ${n(L * 0.4)} ${w} 0 ${w}Z`, fill, `stroke="${edge}" stroke-width="4"`) + line(`M10 0L${n(L * 0.9)} 0`, edge, 2.5) + '</g>';
    }
  };
  fan(10, 74, -66, 170, 262, 17, '#1a0b2c', '#8d4bc4', 280, 200);
  fan(8, 66, -60, 100, 160, 15, '#2c1348', '#b468e6', 276, 200);
  fan(6, 60, -50, 60, 92, 14, '#42206a', '#dc8cff', 272, 204);
  save('raven-eclipse', 500, 500, linear('b', [[0, '#4a2478'], [1, '#12061f']]),
    `<g transform="translate(0 40)">` + [-26, -13, 0, 13, 26].map((a) => `<g transform="rotate(${a} 250 330)">` + path('M236 320L264 320L270 440L250 462L230 440Z', '#1a0b2c', 'stroke="#8d4bc4" stroke-width="4"') + '</g>').join('') +
    mirror(wing) + path('M250 128C300 140 316 220 300 290C290 334 266 362 250 372C234 362 210 334 200 290C184 220 200 140 250 128Z', 'url(#b)', 'stroke="#b468e6" stroke-width="4"') +
    [0, 1, 2, 3].map((k) => line(`M${222 - k * 2} ${218 + k * 30}q14 20 28 0q14 20 28 0`, '#b468e6', 4)).join('') +
    path('M244 84C286 78 306 112 298 150C290 186 214 190 206 150C200 130 206 112 218 102L142 118C160 92 200 74 244 84Z', '#1a0b2c', 'stroke="#dc8cff" stroke-width="5"') + path('M218 102L142 118C160 100 190 90 214 92Z', '#e9b45c') + circle(243, 116, 10, '#fff1c9') + circle(243, 116, 5, '#ff2fae') +
    line('M232 366L224 404M224 404L206 416M224 404L230 422M268 366L276 404M276 404L294 416M276 404L270 422', '#e9b45c', 7) + '</g>');
}
// =====================================================================
// LEGENDARY  (full art, 500 x 700)
// =====================================================================
{
  const r = rng(83);
  let pillars = '';
  for (let i = 0; i < 4; i++) { const x = i * 62; pillars += path(`M${x} 700V${120 + i * 56}L${x + 21} ${50 + i * 56}L${x + 42} ${120 + i * 56}V700Z`, ['#1a0d06', '#2c1608', '#46230b', '#6b3a10'][i]) + line(`M${x + 21} ${120 + i * 56}V700`, '#b8742a', 2); }
  save('hollow-king-bg', 500, 700, radial('s', [[0, '#fff3c4'], [0.3, '#f0a93a'], [0.7, '#7e3a10'], [1, '#1c0a05']], 'cx=".5" cy=".36" r=".72"') + linear('f', [[0, '#120703', 0], [1, '#120703']]),
    `<rect width="500" height="700" fill="url(#s)"/>` + rays(250, 250, 44, 60, 620, '#ffe9a8', 0.4, 8).replace('/>', ' opacity=".4"/>') + mirror(pillars) + `<rect y="360" width="500" height="340" fill="url(#f)"/>`);
  const antler = line('M322 190C390 160 420 100 408 20', INK, 32) + line('M382 128C430 120 462 86 470 44M402 82C376 60 366 38 368 10M352 168C400 176 444 166 470 138', INK, 24) +
    line('M322 190C390 160 420 100 408 20', '#c98a34', 20) + line('M382 128C430 120 462 86 470 44M402 82C376 60 366 38 368 10M352 168C400 176 444 166 470 138', '#c98a34', 13) + line('M326 182C386 152 412 98 403 26', '#ffe6a0', 6);
  const spikes = [[250, 74, 34], [306, 100, 28], [350, 132, 22]];
  save('hollow-king', 500, 700, linear('bone', [[0, '#fff6dc'], [0.6, '#dcb87a'], [1, '#8a5a2a']]) + linear('gold', [[0, '#fff0b0'], [0.45, '#f0b23c'], [1, '#8f4f12']]) + hatch('h', '#5c3413', 9, 3.2) + radial('e', [[0, '#ffffff'], [0.4, '#ffd24a'], [1, '#ff7a1a', 0]]) + linear('c', [[0, '#5b1410'], [1, '#160605']]),
    `<rect y="640" width="500" height="60" fill="#160605"/><g transform="translate(0 -42)">` + mirror(inked('M250 420C340 424 420 470 462 540C486 590 500 640 500 700L250 700Z', 'url(#c)', 9) + line('M300 450C330 530 340 610 338 700M356 466C400 530 424 610 430 700', '#2a0a08', 9) + line('M312 446C344 526 356 610 352 700', '#a8382a', 4) +
      inked('M330 440C380 430 440 452 470 500C440 520 370 512 326 486Z', 'url(#gold)', 8) + inked('M344 486C400 512 450 524 484 556C450 572 392 556 350 526Z', 'url(#gold)', 8)) + '</g><g transform="translate(37.5 0) scale(.85)">' + mirror(antler) +
    inked('M250 156C350 156 386 228 376 306C370 344 352 352 344 372L336 420C320 452 290 470 250 474C210 470 180 452 164 420L156 372C148 352 130 344 124 306C114 228 150 156 250 156Z', 'url(#bone)', 10) +
    mirror(path('M340 184C382 220 382 280 372 312C364 344 352 352 344 372L336 420C330 436 318 446 308 452C322 400 322 370 340 336C356 290 352 230 340 184Z', 'url(#h)') +
      path('M272 312C286 280 336 274 350 296C356 330 336 358 306 358C284 356 270 338 272 312Z', INK) + circle(311, 320, 32, 'url(#e)') + circle(311, 320, 8, '#fff') + line('M268 292C292 264 336 262 360 284', '#8a5a2a', 9) + line('M330 372C318 388 300 394 286 392', '#8a5a2a', 5)) +
    path('M250 340L272 384C262 392 256 384 250 380C244 384 238 392 228 384Z', INK) +
    path('M190 408C230 420 270 420 310 408L302 446C270 460 230 460 198 446Z', INK) + Array.from({ length: 8 }, (_, i) => { const x = 194 + i * 14.2; return path(`M${n(x)} 412h12.4l-1 20q-5 6-10 0Z`, '#fff1cf') + path(`M${n(x + 1)} 454h11l-1-16q-4-5-9 0Z`, '#dcb87a'); }).join('') +
    mirror(spikes.map(([x, y, w]) => inked(`M${x - w / 1.4} 216L${x} ${y}L${x + w / 1.4} 216Z`, 'url(#gold)', 7) + circle(x, y, 9, '#fff3c4', `stroke="${INK}" stroke-width="5"`)).reverse().join('')) +
    inked('M126 204C200 172 300 172 374 204L370 256C300 228 200 228 130 256Z', 'url(#gold)', 9) + line('M136 212C204 184 296 184 364 212', '#fff7d0', 5) +
    inked('M250 184L272 210L250 238L228 210Z', '#e2301e', 6) + path('M250 184L272 210L250 212Z', '#ffb08a') + mirror(inked('M312 194L326 212L314 232L300 212Z', '#e2301e', 5)) +
    '</g><g transform="translate(0 -70)">' + mirror(circle(270, 520, 20, 'url(#gold)', `stroke="${INK}" stroke-width="6"`)) + inked('M250 500L282 540L250 604L218 540Z', 'url(#gold)', 7) + inked('M250 522L266 542L250 576L234 542Z', '#e2301e', 5) + '</g>');
}
{
  const r = rng(97);
  save('last-sunfall-bg', 500, 700, linear('s', [[0, '#2a0a12'], [0.5, '#c2451c'], [0.72, '#ffc14d'], [1, '#3a1208']]) + radial('u', [[0, '#ffffff'], [0.5, '#ffe38a'], [0.85, '#ff9a2e'], [1, '#e2531a']]) + radial('g', [[0, '#ffe9a0', 0.9], [1, '#ff9a2e', 0]]),
    `<rect width="500" height="700" fill="url(#s)"/>` + rays(250, 300, 36, 150, 640, '#ffd36a', 0.42, 12).replace('/>', ' opacity=".5"/>') + circle(250, 300, 290, 'url(#g)') + circle(250, 300, 172, 'url(#u)') +
    line('M250 300L198 226L214 180L160 150M250 300L330 250L352 262L412 214M250 300L300 382L286 420L322 458M250 300L182 350L170 392L110 410', '#a83210', 8) +
    crags(r, 500, 700, 560, 60, 50, '#7a2a12') + crags(r, 500, 700, 610, 60, 36, '#3d120b') + crags(r, 500, 700, 668, 34, 30, '#140504'));
  const chunk = (x, y, a, s) => `<g transform="translate(${x} ${y}) rotate(${a}) scale(${s})">` + inked('M-40-20L6-40L42-10L26 34L-22 36Z', '#ffc14d', 8) + path('M-40-20L6-40L4 0L-22 36Z', '#fff1b0') + path('M4 0L42-10L26 34L-22 36Z', '#d8551c') + '</g>';
  save('last-sunfall', 500, 700, linear('b', [[0, '#8a93a0'], [0.5, '#fffdf2'], [1, '#ffd98a']]) + linear('d', [[0, '#3b3f4d'], [1, '#a8602a']]) + linear('gold', [[0, '#fff0b0'], [0.45, '#f0b23c'], [1, '#8f4f12']]),
    inked('M250 190L286 204L280 566L250 636L220 566L214 204Z', 'url(#b)', 10) + path('M250 190L286 204L280 566L250 636Z', 'url(#d)') + line('M250 216V590', INK, 5) +
    [250, 320, 390, 460].map((y) => line(`M236 ${y}L250 ${y + 16}L264 ${y}M250 ${y + 16}V${y + 40}`, '#ff8a2a', 6)).join('') +
    inked('M250 160C312 160 350 146 404 104C402 158 372 206 300 214L250 226L200 214C128 206 98 158 96 104C150 146 188 160 250 160Z', 'url(#gold)', 10) + line('M118 134C160 170 200 180 250 180C300 180 340 170 382 134', '#fff7d0', 5) +
    inked('M234 62H266V166H234Z', '#4d1a12', 8) + line('M236 86L264 76M236 108L264 98M236 130L264 120M236 152L264 142', '#e8a045', 6) +
    circle(250, 40, 30, 'url(#gold)', `stroke="${INK}" stroke-width="9"`) + circle(250, 40, 12, '#e2301e', `stroke="${INK}" stroke-width="5"`) + inked('M250 168L270 190L250 214L230 190Z', '#e2301e', 6) +
    chunk(84, 270, 10, 0.9) + chunk(424, 330, 60, 0.8) + chunk(120, 430, -30, 0.6) + chunk(392, 180 + 60, 130, 0.5) + chunk(372, 452, 20, 0.65) + chunk(56, 370, 90, 0.4) +
    path('M150 700C152 660 160 640 172 634C168 620 176 608 188 612C200 616 198 632 192 638C210 650 214 676 214 700Z', INK) + line('M200 664L222 640L222 590', INK, 6) + path('M90 700L170 690L260 680L340 688L430 700Z', INK));
}
console.log('art written to', OUT);
