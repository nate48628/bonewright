// Draws the small pictures that attacks are made of, such as flames, bubbles and a
// slash, in the hand-inked style of the cards, and saves them in art/fx/.
// js/ui/attacks.js moves them. This is NOT a build step, like make-art.mjs:
//
//   node tools/make-attacks.mjs [name ...]     (needs Playwright with Chromium)
import { mkdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { INK, reseed, between, paper, pen, form, blob, spiral, eye, stitches } from './ink.mjs';
import { writeVersion } from './offline.mjs';

const OUT = fileURLToPath(new URL('../art/fx/', import.meta.url)), SIZE = 320;
const BONE = '#f3e9d0', DIM = '#c3b393';
const around = (n, radius, x = 200, y = 200, sharp = '') => Array.from({ length: n }, (_, i) => {
  const a = (i / n) * Math.PI * 2 - Math.PI / 2, r = radius(i);
  return `${x + Math.cos(a) * r},${y + Math.sin(a) * r}${sharp}`;
}).join(' ');
/** The same line twice, ink below colour, so that it has an outline. */
const lined = (src, w, color, edge = 11) => {
  const line = (more, c) => { reseed(11); return pen(src, { w: w + more, color: c, taper: 0.12, wob: 1 }); };
  return line(edge, INK) + line(0, color);
};
const flame = (outer, shade, inner, core) =>
  form('200,14! 226,90 292,150 322,236 300,326 236,380 164,382 98,328 78,240 104,176 128,214 140,146 176,96', outer, { shade, shadeBox: [236, 60, 330, 390], w: 9, angle: 78 }) +
  form('204,136! 224,196 268,246 262,322 208,362 148,330 138,262 168,232 188,190', inner, { w: 5, sketch: false }) +
  form('202,250! 230,292 222,334 200,346 176,332 174,292', core, { w: 3, sketch: false }) +
  eye(170, 292, 17, { bags: false, pupil: 0.34, px: 2 }) + eye(232, 290, 20, { bags: false, pupil: 0.3, px: -2 });
const splash = (fill, shade, shine) =>
  form(around(22, (i) => (i % 2 ? between(74, 100) : between(134, 184))), fill, { shade, shadeBox: [220, 40, 390, 390], w: 9 }) +
  [[48, 74, 17], [352, 96, 14], [338, 338, 20], [66, 330, 12]].map(([x, y, r]) => form(blob(x, y, r, r * 1.2), fill, { w: 6, sketch: false })).join('') +
  pen('132,176 146,140 184,126', { w: 13, color: shine, taper: 0.3 }) + form(blob(206, 124, 7), shine, { w: 1, sketch: false });
const SHIELD = '200,26! 270,56 344,62! 346,186 306,292 200,376! 94,292 54,186 56,62! 130,56';

const DRAWINGS = {
  // The path of a blade that swings down on the right.
  slash: () => form('104,20! 236,54 330,132 346,214 306,306 214,366 92,384! 184,326 236,262 246,204 224,132 176,70', BONE, { shade: DIM, shadeBox: [120, 236, 350, 390], w: 7, angle: 30 }) +
    pen('150,44 252,110 292,204 262,292 176,356', { w: 5, color: DIM }) + pen('196,66 274,140 306,214', { w: 3.5, o: 0.7 }) + pen('282,284 236,332 190,354', { w: 3.5, o: 0.7 }),
  star: () => form(around(22, (i) => (i % 2 ? between(82, 98) : between(148, 190)), 200, 200, '!'), '#eda33a', { shade: '#b9651f', shadeBox: [226, 30, 390, 390], w: 9 }) +
    form(around(18, (i) => (i % 2 ? between(44, 54) : between(82, 100)), 200, 200, '!'), '#fdf0c4', { w: 5, sketch: false }),
  dust: () => form('58,270 28,214 66,160 104,150 118,92 184,84 216,50 276,74 294,116 350,132 374,196 344,258 294,286 236,270 196,300 138,280 98,302', '#a39681', { shade: '#756a59', w: 8 }) +
    pen(spiral(148, 180, 42, 1.7, 0.4), { w: 6 }) + pen(spiral(258, 172, 50, 1.8, 2.6, -1), { w: 6 }) + pen(spiral(206, 244, 26, 1.4, 1), { w: 5 }),
  // The upper jaw. The lower one is the same picture upside down.
  jaw: () => form('22,60! 60,30 200,18 340,30 378,60! 372,150 320,176 200,186 80,176 28,150', '#7e2a36', { shade: '#511822', shadeBox: [30, 20, 380, 88], w: 9, angle: 12 }) +
    [40, 92, 148, 204, 260, 314].map((x, i) => form(`${x},${150 + [0, 14, 22, 22, 14, 0][i]}! ${x + 22},${[262, 326, 304, 318, 336, 256][i]}! ${x + 48},${150 + [8, 20, 24, 20, 8, -4][i]}!`, BONE, { shade: DIM, w: 7, sketch: false })).join('') +
    pen('60,92 130,70 200,64 280,70 344,94', { w: 5, color: '#b0525c' }),
  // A look that hurts: narrow where the eye is, on the left.
  beam: () => `<path d="M6 200L394 92L394 308Z" fill="#f6e7b4" opacity=".62"/><path d="M6 200L394 158L394 246Z" fill="#fffbe6" opacity=".85"/>` +
    pen('6,200 140,164 270,124 394,90', { w: 8, taper: 0.08 }) + pen('6,200 140,238 270,274 394,310', { w: 8, taper: 0.08 }) +
    [[130, 188, 250, 172], [170, 216, 330, 234], [270, 196, 380, 192], [290, 150, 370, 132], [280, 254, 372, 278]].map(([a, b, c, d]) => pen(`${a},${b} ${c},${d}`, { w: 5, o: 0.75 })).join(''),
  ring: () => lined(blob(200, 200, 168), 17, BONE, 13) + pen(blob(200, 200, 136), { w: 5, color: BONE, o: 0.8 }),
  sigil: () => lined(blob(200, 200, 178), 12, '#b98ae8') + lined(blob(200, 200, 142), 6, '#b98ae8', 8) +
    [0, 45].map((turn) => `<g transform="rotate(${turn} 200 200)">${lined('100,100! 300,100! 300,300! 100,300! 100,100!', 9, '#d9b8f7', 9)}</g>`).join('') + eye(200, 200, 44, { bags: false, pupil: 0.3 }),
  flame: () => flame('#e2702b', '#a83c1c', '#f6bb3d', '#fff2bf'),
  'flame-blue': () => flame('#3f82bd', '#27507f', '#9ed8ee', '#f2fcff'),
  bubble: () => form(blob(200, 200, 150), '#86b53c', { shade: '#4f7f27', shadeBox: [214, 40, 360, 360], w: 11 }) + pen('112,190 124,132 176,98', { w: 17, color: '#eaf7bd', taper: 0.3 }) + form(blob(206, 96, 9), '#eaf7bd', { w: 1, sketch: false }),
  drop: () => form('200,26! 244,142 304,232 290,328 200,374 110,328 96,232 156,142', '#b3251f', { shade: '#6d1115', shadeBox: [216, 40, 310, 380], w: 10 }) + pen('136,236 134,284 160,322', { w: 15, color: '#f0a79a', taper: 0.3 }),
  claws: () => [0, 1, 2].map((i) => form(`${76 + i * 104},${34 + i * 8}! ${104 + i * 104},${130 + i * 6} ${92 + i * 104},${250 + i * 6} ${36 + i * 104},${362 + i * 8}! ${54 + i * 104},${240 + i * 6} ${62 + i * 104},${130 + i * 6}`, '#b3251f', { shade: '#6d1115', w: 8, sketch: false })).join(''),
  heart: () => form('200,366! 92,276 38,188 48,104 112,58 172,80 200,132! 228,78 292,56 354,106 360,190 306,276', '#64b571', { shade: '#357c49', shadeBox: [232, 50, 380, 380], w: 11 }) + pen('86,158 94,112 136,98', { w: 15, color: '#dcf6d9', taper: 0.3 }) + stitches(232, 176, 276, 262, 4, 26, 6),
  swirl: () => lined(spiral(200, 200, 172, 2.5), 25, '#a06fd6', 15) + form(blob(334, 62, 14), '#d9b8f7', { w: 5, sketch: false }) + form(blob(66, 340, 11), '#d9b8f7', { w: 5, sketch: false }),
  shackle: () => [[92, 96, 0], [128, 132, 1], [160, 164, 0]].map(([x, y, flat]) => pen(blob(x, y, flat ? 30 : 34, flat ? 14 : 20, 0.78), { w: 15, taper: 0 }) + pen(blob(x, y, flat ? 30 : 34, flat ? 14 : 20, 0.78), { w: 6, color: '#a6abb3', taper: 0 })).join('') +
    form(blob(246, 254, 122), '#626872', { shade: '#3b3f47', shadeBox: [256, 130, 380, 380], w: 11 }) + eye(222, 246, 44, { pupil: 0.24, px: -6, py: 6 }) + pen('160,196 176,168 206,150', { w: 11, color: '#aeb5be', taper: 0.3 }),
  shield: () => form(SHIELD, '#8b98a6', { shade: '#5b6673', shadeBox: [204, 20, 350, 380], w: 12 }) + pen('200,60 270,86 316,92 316,184 282,272 200,338 118,272 84,184 84,92 130,86', { w: 8, color: '#cfd8e0', closed: true, taper: 0 }) +
    eye(200, 184, 52, { pupil: 0.26 }) + [[84, 84], [316, 84], [200, 350]].map(([x, y]) => form(blob(x, y, 9), '#d9b25a', { w: 5, sketch: false })).join(''),
  'splash-green': () => splash('#86b53c', '#4f7f27', '#eaf7bd'),
  'splash-ink': () => splash('#2c2536', '#110d17', '#8d84a0'),
  feather: () => form('214,18! 268,96 276,206 236,316 204,340 176,300! 184,268! 150,262! 172,228! 138,206! 166,176! 144,140! 176,112', '#4a3763', { shade: '#291c3b', shadeBox: [212, 20, 290, 350], w: 8, gap: 12 }) + pen('216,40 222,160 206,300 186,388', { w: 9 }),
  clod: () => form(around(9, () => between(104, 160)), '#6b5139', { shade: '#443220', w: 11 }) + form(blob(352, 84, 24), '#6b5139', { w: 7, sketch: false }) + form(blob(52, 330, 18), '#6b5139', { w: 7, sketch: false }) + pen('130,170 160,140 200,136', { w: 9, color: '#9c8160', taper: 0.3 }),
  bolt: () => form('236,10! 96,214! 178,206! 122,392! 314,158! 222,170! 306,10!', '#ffe07a', { shade: '#d8962c', shadeBox: [200, 0, 320, 400], w: 11 }) + pen('236,34 146,184', { w: 9, color: '#fffbe0', taper: 0.3 }),
};

const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch(), page = await browser.newPage();
for (const [name, draw] of Object.entries(DRAWINGS)) {
  if (only.length && !only.includes(name)) continue;
  reseed([...name].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7));
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 400" width="${SIZE}" height="${SIZE}"><defs>${paper}</defs><g filter="url(#paper)">${draw()}</g></svg>`;
  const data = await page.evaluate(async ([svg, size]) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: size, height: size });
    c.getContext('2d').drawImage(img, 0, 0, size, size);
    return c.toDataURL('image/webp', 0.82).split(',')[1];
  }, [svg, SIZE]);
  writeFileSync(`${OUT}${name}.webp`, Buffer.from(data, 'base64'));
}
await browser.close();
writeVersion();
console.log(`Pictures written to ${OUT}`);
