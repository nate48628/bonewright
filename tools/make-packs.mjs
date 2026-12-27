// Paints the foil packs. Not a build step: to use your own art, replace the
// pack-*.webp files in art/ with others of the same name and shape.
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
const skull = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})">` + p('M-34-8C-38-52-18-70 0-70S38-52 34-8C32 2 24 4 22 14L18 26H-18L-22 14C-24 4-32 2-34-8Z', rad([[0, '#e2cfa6'], [0.6, '#8f7852'], [1, '#2c2015']], 'cx=".32" cy=".3" r=".9"')) + e(-14, -16, 11, 12, '#0c0806', 2) + e(15, -16, 10, 12, '#0c0806', 2) + p('M0-4l6 13h-12Z', '#0c0806', 2) + l('M-13 14v11M-4 15v11M5 15v11M13 14v10', '#2a1d12', 3) + '</g>';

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
const jobs = [...Object.keys(FOILS).flatMap((id) => [[`pack-${id}`, 600, 840, pack(id, 'art'), false], [`pack-${id}-glint`, 600, 840, pack(id, 'glint'), false]])];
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
