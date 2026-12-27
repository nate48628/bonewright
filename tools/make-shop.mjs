// Paints the shop, its counter and the foil packs. The shopkeeper stands between
// the first two and is made by make-keeper.py. Not a build step: to use your own
// art, replace the files in art/ with others of the same name and shape.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeList } from './art-list.mjs';
import { reseed, rand, between, pen } from './ink.mjs';

const OUT = fileURLToPath(new URL('../art/', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
let ids = 0;
const defs = [];
const rad = (stops, extra = '') => { const id = `r${++ids}`; defs.push(`<radialGradient id="${id}" ${extra}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</radialGradient>`); return `url(#${id})`; };
const lin = (stops, dir = 'x1="0" y1="0" x2="0" y2="1"') => { const id = `l${++ids}`; defs.push(`<linearGradient id="${id}" ${dir}>${stops.map(([o, c, a = 1]) => `<stop offset="${o}" stop-color="${c}" stop-opacity="${a}"/>`).join('')}</linearGradient>`); return `url(#${id})`; };
const across = 'x1="0" y1="0" x2="1" y2="0"';
for (const b of [2, 4, 8, 16, 34]) defs.push(`<filter id="b${b}" x="-60%" y="-60%" width="220%" height="220%"><feGaussianBlur stdDeviation="${b}"/></filter>`);
const p = (d, fill, blur, o = 1, extra = '') => `<path d="${d}" fill="${fill}" opacity="${o}" ${blur ? `filter="url(#b${blur})"` : ''} ${extra}/>`;
const e = (x, y, rx, ry, fill, blur, o = 1) => `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="${fill}" opacity="${o}" ${blur ? `filter="url(#b${blur})"` : ''}/>`;
const l = (d, c, w, blur, o = 1) => `<path d="${d}" fill="none" stroke="${c}" stroke-width="${w}" stroke-linecap="round" opacity="${o}" ${blur ? `filter="url(#b${blur})"` : ''}/>`;
const clipTo = (d, inner) => { const id = `k${++ids}`; defs.push(`<clipPath id="${id}"><path d="${d}"/></clipPath>`); return `<g clip-path="url(#${id})">${inner}</g>`; };
const warm = (x, y, r, o = 0.8, c = '#ffa04a') => `<circle cx="${x}" cy="${y}" r="${r}" fill="${rad([[0, c, o], [0.35, c, o * 0.42], [1, c, 0]])}" style="mix-blend-mode:screen"/>`;

function candle(x, y, h, w = 26) {
  const wax = lin([[0, '#7a5430'], [0.3, '#f2d6a0'], [0.6, '#d9ae70'], [1, '#6a4526']], across);
  return p(`M${x - w / 2} ${y}V${y - h}Q${x} ${y - h - 8} ${x + w / 2} ${y - h + 3}V${y}Q${x} ${y + 9} ${x - w / 2} ${y}Z`, wax) + p(`M${x - w / 2} ${y - h + 2}q-5 30 1 ${h * 0.5}q6 6 7-8v${-h * 0.4}Z`, '#f0d09a', 2, 0.8) + e(x, y - h + 6, w * 0.44, 20, '#ffdf9a', 4, 0.9) + l(`M${x} ${y - h + 2}v-9`, '#22120a', 3) + p(`M${x} ${y - h - 50}q15 25 8 38q-8 9-16 0q-7-13 8-38Z`, '#ffb347', 2) + p(`M${x} ${y - h - 38}q8 16 4 27q-4 5-8 0q-4-11 4-27Z`, '#fff6d6', 2) + warm(x, y - h - 24, 90, 0.16);
}
const bottle = (x, y, w, h, c) => p(`M${x} ${y}v${-h * 0.6}q0-${h * 0.12} ${w * 0.34}-${h * 0.16}v${-h * 0.2}h${w * 0.32}v${h * 0.2}q${w * 0.34} ${h * 0.04} ${w * 0.34} ${h * 0.16}v${h * 0.6}Z`, lin([[0, '#0c0b0a'], [0.25, c], [0.55, '#15110e'], [1, '#080706']], across)) + l(`M${x + w * 0.22} ${y - 10}v${-h * 0.42}`, '#e8c48a', 3, 2, 0.55);
const tome = (x, y, w, h, c) => `<rect x="${x}" y="${y - h}" width="${w}" height="${h}" rx="3" fill="${lin([[0, '#0b0807'], [0.35, c], [1, '#0a0706']], across)}"/><rect x="${x}" y="${y - h * 0.82}" width="${w}" height="4" fill="#b88a4a" opacity=".5"/><rect x="${x}" y="${y - h * 0.24}" width="${w}" height="4" fill="#b88a4a" opacity=".5"/>`;
const skull = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">` + p('M-34-8C-38-52-18-70 0-70S38-52 34-8C32 2 24 4 22 14L18 26H-18L-22 14C-24 4-32 2-34-8Z', rad([[0, '#e2cfa6'], [0.6, '#8f7852'], [1, '#2c2015']], 'cx=".32" cy=".3" r=".9"')) + e(-14, -16, 11, 12, '#0c0806', 2) + e(15, -16, 10, 12, '#0c0806', 2) + p('M0-4l6 13h-12Z', '#0c0806', 2) + l('M-13 14v11M-4 15v11M5 15v11M13 14v10', '#2a1d12', 3) + '</g>';

function shop() {
  reseed(77);
  let s = `<rect width="860" height="1520" fill="${lin([[0, '#1a1210'], [0.5, '#2a1b14'], [1, '#0d0908']])}"/>`;
  // Shelves
  const wood = lin([[0, '#5a3a22'], [0.3, '#2f1d12'], [1, '#120b07']]);
  for (const [i, y] of [190, 400, 610].entries()) {
    s += `<rect y="${y - 180}" width="860" height="180" fill="#0c0807" opacity=".75"/>`;
    for (let x = 14; x < 830;) {
      const w = between(26, 54), k = rand();
      if (x > 215 && x < 610 && i > 0) { x += 40; continue; }
      if (k < 0.55) s += tome(x, y, w * 0.8, between(96, 150), ['#5d2420', '#28463c', '#5a4320', '#33304c'][Math.floor(rand() * 4)]);
      else if (k < 0.86) s += bottle(x, y, w * 1.15, between(90, 140), ['#2f6b54', '#7a4a1e', '#45406e'][Math.floor(rand() * 3)]);
      else { s += skull(x + 36, y - 22, 0.85); x += 34; }
      x += w * 1.05 + 5;
    }
    s += `<rect y="${y}" width="860" height="26" fill="${wood}"/><rect y="${y + 26}" width="860" height="26" fill="#000" opacity=".5" filter="url(#b8)"/>`;
  }
  s += e(430, 480, 420, 470, '#0a0605', 34, 0.62) + warm(80, 560, 430, 0.5) + warm(790, 520, 430, 0.45);
  // Hanging charms
  for (const [x, y] of [[150, 90], [700, 120], [620, 60]]) s += l(`M${x} 0V${y}`, '#6a4a2c', 3) + skull(x, y + 40, 0.5);

  const back = s;
  s = '';

  // Counter
  s += `<rect y="1010" width="860" height="510" fill="${lin([[0, '#6e4526'], [0.12, '#452a18'], [0.5, '#22140c'], [1, '#0a0604']])}"/>`;
  for (let i = 0; i < 26; i++) { const y = 1024 + i * i * 0.8; s += l(`M-10 ${y}C200 ${y + between(-8, 8)} 560 ${y + between(-8, 8)} 870 ${y + between(-4, 4)}`, i % 3 ? '#1a0e07' : '#9a6a3c', between(1.5, 4), 2, 0.42); }
  s += `<rect y="1004" width="860" height="9" fill="#c98d52" opacity=".7" filter="url(#b2)"/>` + e(430, 1200, 330, 150, '#000', 34, 0.55);
  // Fanned cards and candles on the counter
  for (const [x, y, r] of [[118, 1078, -26], [142, 1070, -12], [170, 1070, 3]]) s += `<g transform="translate(${x} ${y}) rotate(${r}) skewX(-8)"><rect x="-36" y="-26" width="76" height="58" rx="5" fill="#000" opacity=".5" filter="url(#b4)"/><rect x="-38" y="-32" width="76" height="58" rx="5" fill="${lin([[0, '#6d2a26'], [1, '#2b0d0d']])}" stroke="#c79a55" stroke-width="2.5"/><circle r="11" cy="-3" fill="none" stroke="#c79a55" stroke-width="2.5"/></g>`;
  s += candle(64, 1030, 128, 34) + candle(794, 1034, 160, 36) + candle(742, 1052, 82, 30) + skull(690, 1062, 0.95);
  const shade = `<rect width="860" height="1520" fill="${rad([[0.45, '#000', 0], [1, '#050302', 0.85]], 'cx=".5" cy=".42" r=".8"')}"/>`;
  const glow = `<ellipse cx="450" cy="560" rx="420" ry="430" fill="${rad([[0, '#2f5f7a', 0.55], [1, '#0f2433', 0]])}"/>`;
  return { back: back + glow + shade, counter: s + `<rect y="1004" width="860" height="516" fill="${rad([[0.45, '#000', 0], [1, '#050302', 0.8]], 'cx=".5" cy=".1" r=".9"')}"/>` };
}

// Foil packs. The printed art is lit as crinkled foil by an SVG lighting filter.
// A second picture holds only the highlights, lit from the other side: fading it
// in and out makes light travel over the creases.
const FOILS = {
  standard: { base: ['#4a060c', '#c01722', '#8d0d18', '#d92a2e', '#560810'], trim: '#f1c98a', core: ['#4a2411', '#1b0b06'], ring: ['#fff0c4', '#c98d3c', '#5a3210'], glint: '#ffd9c9', seed: 11 },
  gilded: { base: ['#5a3a08', '#e9b844', '#a06e16', '#ffe08a', '#6b4508'], trim: '#1c1230', core: ['#3b2263', '#0f0820'], ring: ['#f3ecff', '#8d6fd1', '#2b1656'], glint: '#fff6d8', seed: 29 },
};
const zig = (() => { // serrated top and bottom edges, slightly pinched sides
  const n = 40, w = 600 / n;
  const top = [...Array(n)].map((_, i) => `L${i * w + w / 2} 0L${(i + 1) * w} 11`).join('');
  const low = [...Array(n)].map((_, i) => `L${600 - i * w - w / 2} 840L${600 - (i + 1) * w} 829`).join('');
  return `M0 11${top}L600 104Q590 440 600 776L600 829${low}L0 776Q10 440 0 104Z`;
})();

function pack(id, part) {
  const f = FOILS[id];
  // Smooth folds read as foil when they are mapped to bright and dark bands,
  // the way polished metal mirrors a room. A finer layer adds sharp creases.
  const id2 = `foil-${id}-${part}`;
  const mono = (from, to) => `<feColorMatrix in="${from}" values="1.5 0 0 0 -.25 1.5 0 0 0 -.25 1.5 0 0 0 -.25 0 0 0 0 1" result="${to}"/>`;
  const bands = (table) => `<feComponentTransfer in="folds" result="bands">${['R', 'G', 'B'].map((c) => `<feFunc${c} type="table" tableValues="${table}"/>`).join('')}</feComponentTransfer>`;
  const folds = `<feTurbulence type="fractalNoise" baseFrequency=".0075 .0024" numOctaves="2" seed="${f.seed}" result="n"/>${mono('n', 'folds')}`;
  const creases = (x, y) => `<feTurbulence type="turbulence" baseFrequency=".011 .006" numOctaves="2" seed="${f.seed + 4}" result="c"/><feColorMatrix in="c" values="0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0" result="bumps"/><feSpecularLighting in="bumps" surfaceScale="16" specularConstant="1" specularExponent="38" lighting-color="${f.glint}" result="shine"><fePointLight x="${x}" y="${y}" z="420"/></feSpecularLighting>`;
  if (part === 'glint') {
    const tint = f.glint.match(/\w\w/g).map((h) => (parseInt(h, 16) / 255).toFixed(2));
    defs.push(`<filter id="${id2}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${folds}${bands('0 0 0 0 .75 .05 0 0 0 0 .1 .95 .08 0 0 0 0 0')}<feColorMatrix in="bands" values="0 0 0 0 ${tint[0]} 0 0 0 0 ${tint[1]} 0 0 0 0 ${tint[2]} .8 0 0 0 0"/></filter>`);
    // Thinner over the medallion, so the print stays readable.
    defs.push(`<mask id="m-${id}"><rect width="600" height="840" fill="#fff"/><circle cx="300" cy="442" r="150" fill="#555" filter="url(#b16)"/></mask>`);
    return clipTo(zig, `<g mask="url(#m-${id})"><rect width="600" height="840" filter="url(#${id2})"/></g>`);
  }
  defs.push(`<filter id="${id2}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${folds}${bands('.3 .4 .5 .44 .36 .46 .5 .9 .5 .36 .42 .52 .46 .78 .44 .3')}${creases(120, 120)}<feBlend in="bands" in2="SourceGraphic" mode="hard-light" result="hard"/><feComposite in="hard" in2="SourceGraphic" operator="arithmetic" k1="0" k2=".85" k3=".15" k4="0" result="m"/><feComposite in="shine" in2="m" operator="arithmetic" k1="0" k2=".55" k3="1" k4="0"/></filter>`);
  let s = `<rect width="600" height="840" fill="${lin(f.base.map((c, i) => [i / 4, c]), 'x1="0" y1="0" x2="1" y2=".35"')}"/>`;
  s += `<path d="M42 150H558V734H42Z" fill="none" stroke="${f.trim}" stroke-width="6"/><path d="M58 166H542V718H58Z" fill="none" stroke="${f.trim}" stroke-width="2.5"/>`;
  for (const [x, y] of [[42, 150], [558, 150], [42, 734], [558, 734]]) s += `<path d="M${x} ${y - 24}L${x + 24} ${y}L${x} ${y + 24}L${x - 24} ${y}Z" fill="${f.trim}"/>`;
  s += [...Array(24)].map((_, i) => { const a = (i / 24) * 6.2832, r = i % 2 ? 224 : 252; return `<path d="M${300 + Math.cos(a - 0.05) * 170} ${442 + Math.sin(a - 0.05) * 170}L${300 + Math.cos(a) * r} ${442 + Math.sin(a) * r}L${300 + Math.cos(a + 0.05) * 170} ${442 + Math.sin(a + 0.05) * 170}Z" fill="${f.trim}"/>`; }).join('');
  s += `<circle cx="300" cy="442" r="180" fill="${rad([[0, f.ring[0]], [0.45, f.ring[1]], [1, f.ring[2]]], 'cx=".34" cy=".28" r=".9"')}"/><circle cx="300" cy="442" r="152" fill="${rad([[0, f.core[0]], [1, f.core[1]]])}"/>`;
  let body = `<g filter="url(#${id2})">${s}</g>`;
  body += skull(300, 482, 2.15) + (id === 'gilded' ? `<path d="M222 352L214 274L258 310L300 258L342 310L386 274L378 352Q300 330 222 352Z" fill="${lin([[0, '#fff3b8'], [0.5, '#e0a52e'], [1, '#7a4c0a']])}" stroke="#2a1604" stroke-width="5"/>` : '');
  // Soft bulge: the packet is full in the middle and flat at the seams.
  body += `<rect width="600" height="840" fill="${lin([[0, '#000', 0.5], [0.09, '#000', 0], [0.9, '#000', 0], [1, '#000', 0.6]], across)}"/>` + e(210, 330, 150, 250, '#fff', 34, 0.1);
  // Heat-sealed ends
  for (const [y, h] of [[0, 100], [780, 60]]) {
    body += [...Array(60)].map((_, i) => `<rect x="${i * 10}" y="${y}" width="4" height="${h}" fill="#fff" opacity=".3"/><rect x="${i * 10 + 5}" y="${y}" width="4" height="${h}" fill="#000" opacity=".38"/>`).join('');
    body += `<rect y="${y ? y - 5 : y + h}" width="600" height="5" fill="#000" opacity=".5" filter="url(#b2)"/><rect y="${y ? y - 9 : y + h + 5}" width="600" height="3" fill="#fff" opacity=".45"/>`;
  }
  return clipTo(zig, body);
}

const grain = '<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .9 0 0 0 0 .8 0 0 0 .5 -.2"/></filter>';
const browser = await chromium.launch();
const page = await browser.newPage();
const scene = shop();
const jobs = [['shop', 860, 1520, scene.back, true], ['shop-counter', 860, 1520, scene.counter, false], ...Object.keys(FOILS).flatMap((id) => [[`pack-${id}`, 600, 840, pack(id, 'art'), false], [`pack-${id}-glint`, 600, 840, pack(id, 'glint'), false]])];
for (const [name, W, H, body, g] of jobs) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs.join('')}${grain}</defs>${body}${g ? `<rect width="${W}" height="${H}" filter="url(#grain)" opacity=".16"/>` : ''}</svg>`;
  const data = await page.evaluate(async ([svg, W, H]) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const c = Object.assign(document.createElement('canvas'), { width: W, height: H });
    c.getContext('2d').drawImage(img, 0, 0);
    return c.toDataURL('image/webp', 0.84).split(',')[1];
  }, [svg, W, H]);
  writeFileSync(`${OUT}${name}.webp`, Buffer.from(data, 'base64'));
}
await browser.close();
writeList();
