// Paints the foil packs and the app icon. Not a build step: to use your own art, replace
// the pack-*.webp files in art/, or the pictures in icons/, with others of the same name
// and shape.
import { writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { writeVersion } from './offline.mjs';
import { form, pen, points, reseed, scratch, stitches } from './ink.mjs';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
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
// The emblem: a sabre with a peeled banana for a hilt, in the pen and ink of the cards.
// Drawn twice from the same seed: the whole of it is printed on the foil, and its
// lines again on top, so they stay black where the foil shines.
const EDGE = [[300, -4], [346, 130], [398, 290], [446, 392], [522, 528], [618, 648], [702, 722], [800, 800]];
const BACK = [[300, -4], [272, 184], [289, 334], [341, 473], [416, 612], [529, 748], [645, 830], [752, 884]];
const along = (t) => EDGE.map(([x, y], i) => [x + (BACK[i][0] - x) * t, y + (BACK[i][1] - y) * t].join());
function sabre(inkOnly = false) {
  reseed(7);
  const c = (color) => (inkOnly ? 'none' : color);
  const shape = (src, fill, w = 13) => form(src, c(fill), { w, sketch: false });
  const line = (src, w, more = {}) => pen(src, { w, wob: 2.5, ...more });
  const fill = (from, to, color) => `<path d="M${[...points(from.join(' ')), ...points(to.join(' ')).reverse()].map((q) => q.join(' ')).join('L')}Z" fill="${c(color)}"/>`;
  /** A strip that narrows towards its end. */
  const strip = (src, w, color, thin = 0.35) => {
    const mid = points(src), left = [], right = [];
    mid.forEach(([x, y], i) => {
      const p = mid[Math.max(0, i - 1)], q = mid[Math.min(mid.length - 1, i + 1)], h = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const half = (w / 2) * (1 - (1 - thin) * (i / mid.length) ** 1.5);
      left.push([x - ((q[1] - p[1]) / h) * half, y + ((q[0] - p[0]) / h) * half]);
      right.push([x + ((q[1] - p[1]) / h) * half, y - ((q[0] - p[0]) / h) * half]);
    });
    return shape([...left, ...right.reverse(), left[0]], color, 11);
  };
  // Blade: the dark back, the flesh of the fruit in the middle, the bright edge
  const deep = along(0.66), high = along(0.27), blade = [...along(0), ...along(1).reverse().slice(0, -1)];
  let s = fill(along(0), high, '#fffdf0') + fill(high, deep, '#dfa050') + fill(deep, along(1), '#5b431f');
  s += line(deep.join(' '), 7) + line(high.join(' '), 5);
  s += scratch([...points(deep.join(' ')), ...points(along(1).join(' ')).reverse()], [260, 60, 780, 900], { angle: 20, gap: 27, w: 5, o: 0.8 });
  for (const [x, y] of [[388, 340], [476, 505], [604, 676]]) s += line(`${x},${y} ${x + 4},${y + 24} ${x - 6},${y + 44}`, 5);
  s += line(`${blade.join(' ')} ${blade[0]}`, 14, { taper: 0.02 });

  // The hilt is larger than life, so it can be read on a small pack.
  s += '<g transform="translate(782 836) scale(1.42) translate(-790 -836)">';
  s += strip('780,872 722,908 700,964 732,1016 800,1030 846,1058 850,1104 812,1120 796,1092', 25, '#ffd72e');
  s += strip('846,872 812,820 806,768 828,722 872,700', 30, '#ffd72e', 0.4) + shape('860,694! 878,688! 884,704! 868,712!', '#3a2716', 8);
  const hilt = '786,834! 838,828 910,866 978,926 1012,986 1010,1040 1028,1092! 996,1122! 974,1080 944,1024 900,972 840,924 796,888';
  s += shape(hilt, '#ffdc33');
  s += `<path d="M806 898L840 924C868 946 884 956 900 972C920 996 934 1010 944 1024C958 1050 966 1064 974 1080L996 1122L1010 1108C1002 1080 992 1060 984 1036C968 1000 940 962 908 934C872 908 836 896 806 898Z" fill="${c('#b87a12')}"/>`;
  s += line('832,850 900,892 958,954 988,1022 1004,1074', 6) + line('872,868 930,908 974,960', 4);
  s += scratch('806,898! 840,924 900,972 944,1024 996,1122! 1010,1108! 984,1036 908,934', [800, 890, 1020, 1125], { angle: 30, gap: 21, w: 4, o: 0.75 });
  s += line(`${hilt.replace(/!/g, '')} 786,834`, 11, { taper: 0 }) + shape('1008,1082! 1032,1090! 1000,1132! 984,1106!', '#3a2716', 9);
  // The peel folded over the front, pale on its inside
  s += shape('796,830! 756,856 752,898 786,938 842,962! 852,944! 834,898 814,852', '#fff3c4', 11) + line('778,868 800,908 834,940', 5) + line('794,864 812,896', 4);
  s += stitches(916, 890, 950, 926, 2, 34, 7);
  return `${s}</g>`;
}
const SABRE = 'translate(300 444) scale(.4) translate(-672 -628)'; // from the drawing's size to the middle of the pack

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
    // A little thinner over the medallion, so the print stays readable.
    defs.push(`<mask id="m-${id}"><rect width="600" height="840" fill="#fff"/><circle cx="300" cy="442" r="150" fill="#999" filter="url(#b16)"/></mask>`);
    return clipTo(zig, `<g mask="url(#m-${id})"><rect width="600" height="840" filter="url(#${id2})"/></g>`);
  }
  defs.push(`<filter id="${id2}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB">${folds}${bands('.3 .4 .5 .44 .36 .46 .5 .9 .5 .36 .42 .52 .46 .78 .44 .3')}${creases(120, 120)}<feBlend in="bands" in2="SourceGraphic" mode="hard-light" result="hard"/><feComposite in="hard" in2="SourceGraphic" operator="arithmetic" k1="0" k2=".85" k3=".15" k4="0" result="m"/><feComposite in="shine" in2="m" operator="arithmetic" k1="0" k2=".55" k3="1" k4="0"/></filter>`);
  let s = `<rect width="600" height="840" fill="${lin(f.base.map((c, i) => [i / 4, c]), 'x1="0" y1="0" x2="1" y2=".35"')}"/>`;
  s += `<path d="M42 150H558V734H42Z" fill="none" stroke="${f.trim}" stroke-width="6"/><path d="M58 166H542V718H58Z" fill="none" stroke="${f.trim}" stroke-width="2.5"/>`;
  for (const [x, y] of [[42, 150], [558, 150], [42, 734], [558, 734]]) s += `<path d="M${x} ${y - 24}L${x + 24} ${y}L${x} ${y + 24}L${x - 24} ${y}Z" fill="${f.trim}"/>`;
  s += [...Array(24)].map((_, i) => { const a = (i / 24) * 6.2832, r = i % 2 ? 224 : 252; return `<path d="M${300 + Math.cos(a - 0.05) * 170} ${442 + Math.sin(a - 0.05) * 170}L${300 + Math.cos(a) * r} ${442 + Math.sin(a) * r}L${300 + Math.cos(a + 0.05) * 170} ${442 + Math.sin(a + 0.05) * 170}Z" fill="${f.trim}"/>`; }).join('');
  s += `<circle cx="300" cy="442" r="180" fill="${rad([[0, f.ring[0]], [0.45, f.ring[1]], [1, f.ring[2]]], 'cx=".34" cy=".28" r=".9"')}"/><circle cx="300" cy="442" r="152" fill="${rad([[0, f.core[0]], [1, f.core[1]]])}"/>`;
  // The emblem is pressed into the foil: a dark dent around it, creases and light across
  // it, and a raised rim that catches the light at the top left.
  const all = `<g transform="${SABRE}">${sabre()}</g>`;
  defs.push(`<filter id="dent-${id}" x="0" y="0" width="100%" height="100%"><feMorphology in="SourceAlpha" operator="dilate" radius="5"/><feGaussianBlur stdDeviation="7"/><feOffset dx="5" dy="7"/><feComponentTransfer><feFuncA type="linear" slope=".9"/></feComponentTransfer></filter>`);
  defs.push(`<filter id="rim-${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="5" result="h"/><feSpecularLighting in="h" surfaceScale="7" specularConstant=".9" specularExponent="22" lighting-color="${f.glint}"><feDistantLight azimuth="225" elevation="42"/></feSpecularLighting><feComposite in2="SourceAlpha" operator="in"/></filter>`);
  const flat = (inner) => `<rect width="600" height="840" fill="#000" opacity="0"/>${inner}`; // keeps the filter's box as large as the pack
  let body = `<g filter="url(#${id2})">${s}<g filter="url(#dent-${id})">${flat(all)}</g>${all}</g>`;
  body += `<g opacity=".8" transform="${SABRE}">${sabre(true)}</g><g filter="url(#rim-${id})">${flat(all)}</g>`;
  // Soft bulge: the packet is full in the middle and flat at the seams.
  body += `<rect width="600" height="840" fill="${lin([[0, '#000', 0.5], [0.09, '#000', 0], [0.9, '#000', 0], [1, '#000', 0.6]], across)}"/>` + e(210, 330, 150, 250, '#fff', 34, 0.1);
  // Heat-sealed ends
  for (const [y, h] of [[0, 100], [780, 60]]) {
    body += [...Array(60)].map((_, i) => `<rect x="${i * 10}" y="${y}" width="4" height="${h}" fill="#fff" opacity=".3"/><rect x="${i * 10 + 5}" y="${y}" width="4" height="${h}" fill="#000" opacity=".38"/>`).join('');
    body += `<rect y="${y ? y - 5 : y + h}" width="600" height="5" fill="#000" opacity=".5" filter="url(#b2)"/><rect y="${y ? y - 9 : y + h + 5}" width="600" height="3" fill="#fff" opacity=".45"/>`;
  }
  return clipTo(zig, body);
}

// The app icon: the sabre on the same red foil, with calmer creases and a darker middle so
// it can be read at the size of a fingertip. Phones cut a maskable icon to any shape
// inside a circle, so there the sabre is smaller.
function appIcon(size) {
  const at = `translate(512 512) rotate(-14) scale(${size}) translate(-694 -640)`, f = FOILS.standard, id = `icon-${ids++}`;
  const table = '.34 .42 .5 .45 .38 .46 .5 .68 .5 .38 .44 .52 .46 .63 .45 .34';
  defs.push(`<filter id="${id}" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feTurbulence type="fractalNoise" baseFrequency=".0044 .0014" numOctaves="2" seed="11"/><feColorMatrix values="1.5 0 0 0 -.25 1.5 0 0 0 -.25 1.5 0 0 0 -.25 0 0 0 0 1"/><feComponentTransfer>${['R', 'G', 'B'].map((c) => `<feFunc${c} type="table" tableValues="${table}"/>`).join('')}</feComponentTransfer><feGaussianBlur stdDeviation="5" result="bands"/><feBlend in="bands" in2="SourceGraphic" mode="hard-light"/></filter>`);
  defs.push(`<filter id="${id}-dent" x="0" y="0" width="100%" height="100%"><feMorphology in="SourceAlpha" operator="dilate" radius="10"/><feGaussianBlur stdDeviation="14"/><feOffset dx="9" dy="13"/></filter>`);
  defs.push(`<filter id="${id}-rim" x="0" y="0" width="100%" height="100%" color-interpolation-filters="sRGB"><feGaussianBlur in="SourceAlpha" stdDeviation="9" result="h"/><feSpecularLighting in="h" surfaceScale="12" specularConstant=".9" specularExponent="22" lighting-color="${f.glint}"><feDistantLight azimuth="225" elevation="42"/></feSpecularLighting><feComposite in2="SourceAlpha" operator="in"/></filter>`);
  const all = `<rect width="1024" height="1024" fill="#000" opacity="0"/><g transform="${at}">${sabre()}</g>`;
  return `<g filter="url(#${id})"><rect width="1024" height="1024" fill="${lin(f.base.map((c, i) => [i / 4, c]), 'x1="0" y1="0" x2="1" y2=".6"')}"/><rect width="1024" height="1024" fill="${rad([[0, '#2a0206', 0.72], [0.55, '#2a0206', 0.42], [1, '#2a0206', 0]], 'r=".62"')}"/><g filter="url(#${id}-dent)">${all}</g>${all}</g>` +
    `<g opacity=".85" transform="${at}">${sabre(true)}</g><g filter="url(#${id}-rim)">${all}</g>`;
}

const browser = await chromium.launch();
const page = await browser.newPage();
/** Draws an SVG at each size wanted, and saves the pictures. */
async function paint(body, W, H, files, type, quality) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}"><defs>${defs.join('')}</defs>${body}</svg>`;
  const all = await page.evaluate(async ([svg, W, H, sizes, type, quality]) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const full = Object.assign(document.createElement('canvas'), { width: W, height: H });
    full.getContext('2d').drawImage(img, 0, 0);
    return Promise.all(sizes.map(async (width) => {
      if (width === W) return full.toDataURL(type, quality).split(',')[1];
      const c = Object.assign(document.createElement('canvas'), { width, height: Math.round((H * width) / W) });
      c.getContext('2d').drawImage(await createImageBitmap(full, { resizeWidth: c.width, resizeHeight: c.height, resizeQuality: 'high' }), 0, 0);
      return c.toDataURL(type, quality).split(',')[1];
    }));
  }, [svg, W, H, files.map(([, width]) => width), type, quality]);
  files.forEach(([name], i) => writeFileSync(ROOT + name, Buffer.from(all[i], 'base64')));
}
for (const id of Object.keys(FOILS)) {
  await paint(pack(id, 'art'), 600, 840, [[`art/pack-${id}.webp`, 600]], 'image/webp', 0.84);
  await paint(pack(id, 'glint'), 600, 840, [[`art/pack-${id}-glint.webp`, 600]], 'image/webp', 0.84);
}
await paint(appIcon(0.8), 1024, 1024, [['icons/sabre-512.png', 512], ['icons/sabre-192.png', 192], ['icons/sabre-180.png', 180]], 'image/png');
await paint(appIcon(0.55), 1024, 1024, [['icons/sabre-maskable-512.png', 512]], 'image/png');
await browser.close();
writeVersion();
