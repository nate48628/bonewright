// Paints the shop scene, the shopkeeper and the card pack: soft light
// and shadow rather than ink, to contrast with the hand-drawn cards.
// Not a build step. To use your own art, replace art/shop.webp (portrait, about
// 860 x 1500, face in the top half) or art/pack.webp (600 x 840).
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
  return p(`M${x - w / 2} ${y}V${y - h}Q${x} ${y - h - 8} ${x + w / 2} ${y - h + 3}V${y}Q${x} ${y + 9} ${x - w / 2} ${y}Z`, wax) + p(`M${x - w / 2} ${y - h + 2}q-5 30 1 ${h * 0.5}q6 6 7-8v${-h * 0.4}Z`, '#f0d09a', 2, 0.8) + e(x, y - h + 6, w * 0.44, 20, '#ffdf9a', 4, 0.9) + l(`M${x} ${y - h + 2}v-9`, '#22120a', 3) + p(`M${x} ${y - h - 50}q15 25 8 38q-8 9-16 0q-7-13 8-38Z`, '#ffb347', 2) + p(`M${x} ${y - h - 38}q8 16 4 27q-4 5-8 0q-4-11 4-27Z`, '#fff6d6', 2) + warm(x, y - h - 24, 230, 0.6);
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

  s += shopkeeper();

  // Counter
  s += `<rect y="1010" width="860" height="510" fill="${lin([[0, '#6e4526'], [0.12, '#452a18'], [0.5, '#22140c'], [1, '#0a0604']])}"/>`;
  for (let i = 0; i < 26; i++) { const y = 1024 + i * i * 0.8; s += l(`M-10 ${y}C200 ${y + between(-8, 8)} 560 ${y + between(-8, 8)} 870 ${y + between(-4, 4)}`, i % 3 ? '#1a0e07' : '#9a6a3c', between(1.5, 4), 2, 0.42); }
  s += `<rect y="1004" width="860" height="9" fill="#c98d52" opacity=".7" filter="url(#b2)"/>` + e(430, 1200, 330, 150, '#000', 34, 0.55);
  // Gloved hands resting on the edge
  for (const k of [1, -1]) {
    s += `<g transform="translate(${430 + k * 226} 996) scale(${k} 1)">` + p('M96-84C60-70 0-50-30-22L-24 34C20 40 80 34 130 10Z', lin([[0, '#3d2f27'], [1, '#110b08']]), 2) + e(-46, 34, 78, 20, '#000', 8, 0.7);
    for (let f = 0; f < 4; f++) s += p(`M${-34 - f * 3} ${-20 + f * 11}C${-66 - f * 5} ${-26 + f * 11} ${-104 + f * 5} ${-14 + f * 12} ${-116 + f * 9} ${0 + f * 11}C${-116 + f * 9} ${12 + f * 10} ${-96} ${14 + f * 9} ${-40} ${6 + f * 9}Z`, lin([[0, '#8b6748'], [0.5, '#4d3524'], [1, '#1c110b']]), 0) + l(`M${-52} ${-18 + f * 11}q-28-3-50 10`, '#d39c68', 3, 2, 0.6);
    s += p('M-22-28C-46-34-60-50-78-46C-90-40-76-26-60-18Z', '#6b4c34', 2) + '</g>';
  }
  // Fanned cards and candles on the counter
  for (const [x, y, r] of [[118, 1078, -26], [142, 1070, -12], [170, 1070, 3]]) s += `<g transform="translate(${x} ${y}) rotate(${r}) skewX(-8)"><rect x="-36" y="-26" width="76" height="58" rx="5" fill="#000" opacity=".5" filter="url(#b4)"/><rect x="-38" y="-32" width="76" height="58" rx="5" fill="${lin([[0, '#6d2a26'], [1, '#2b0d0d']])}" stroke="#c79a55" stroke-width="2.5"/><circle r="11" cy="-3" fill="none" stroke="#c79a55" stroke-width="2.5"/></g>`;
  s += candle(64, 1030, 128, 34) + candle(794, 1034, 160, 36) + candle(742, 1052, 82, 30) + skull(690, 1062, 0.95);
  s += `<rect width="860" height="1520" fill="${rad([[0.45, '#000', 0], [1, '#050302', 0.85]], 'cx=".5" cy=".42" r=".8"')}"/>`;
  return s;
}

// Semi-realistic illustration: clean tapered linework over smooth, layered
// shading, a warm key light from the candles and a cold rim light behind.
function shopkeeper() {
  const LINE = '#140a08';
  const ink = (d, w = 4, o = 0.95, c = LINE) => pen(d, { w, color: c, wob: 0.3, taper: 0.3, o });
  const both = (f) => f(1) + f(-1);
  const X = (k, x) => 430 + k * x;
  let s = e(430, 720, 430, 460, '#000', 34, 0.75) + `<ellipse cx="430" cy="430" rx="330" ry="360" fill="${rad([[0, '#2f7f86', 0.5], [1, '#0f3338', 0]])}"/>`;

  // Long coat with a high collar
  const coat = 'M430 640C360 640 300 652 232 688C120 730 66 830 40 1060H820C794 830 740 730 628 688C560 652 500 640 430 640Z';
  s += p(coat, lin([[0, '#433043'], [0.4, '#2a1d2c'], [1, '#110b13']]));
  s += clipTo(coat, e(130, 850, 90, 230, '#a8643a', 34, 0.16) + e(740, 850, 80, 230, '#a8643a', 34, 0.14) + both((k) => l(`M${X(k, 206)} 700C${X(k, 330)} 750 ${X(k, 366)} 860 ${X(k, 392)} 1060`, '#5fc6c8', 9, 4, 0.55) + l(`M${X(k, 190)} 760C${X(k, 214)} 860 ${X(k, 206)} 960 ${X(k, 190)} 1060`, '#07040a', 22, 8, 0.8) + l(`M${X(k, 270)} 780C${X(k, 300)} 880 ${X(k, 300)} 980 ${X(k, 292)} 1060`, '#07040a', 16, 8, 0.7) + l(`M${X(k, 238)} 760C${X(k, 262)} 860 ${X(k, 256)} 960 ${X(k, 246)} 1060`, '#8d5f70', 8, 4, 0.5)));
  s += both((k) => ink([[X(k, 198), 688], [X(k, 310), 742], [X(k, 366), 850], [X(k, 390), 1050]].map((q) => q.join()).join(' '), 6) + ink([[X(k, 214), 740], [X(k, 236), 850], [X(k, 222), 1040]].map((q) => q.join()).join(' '), 4, 0.8));
  // Brocade waistcoat and buttons
  const vest = 'M430 660L330 668L352 1060H508L530 668Z';
  s += p(vest, lin([[0, '#7a2a2c'], [1, '#33100f']])) + clipTo(vest, [...Array(40)].map((_, i) => { const x = 346 + (i % 6) * 34 + (Math.floor(i / 6) % 2) * 17, y = 700 + Math.floor(i / 6) * 54; return p(`M${x} ${y - 15}L${x + 9} ${y}L${x} ${y + 15}L${x - 9} ${y}Z`, '#d59a4a', 0, 0.34); }).join('') + e(340, 860, 36, 230, '#120405', 16, 0.8) + e(520, 860, 36, 230, '#120405', 16, 0.8)) + l('M430 760V1060', '#1d0808', 4);
  for (const y of [790, 860, 930, 1000]) s += e(430, y, 9, 9, rad([[0, '#fff0b8'], [0.5, '#c98d35'], [1, '#4a2a0e']], 'cx=".35" cy=".3"'));
  s += both((k) => { const lapel = `M${X(k, 92)} 648C${X(k, 128)} 700 ${X(k, 120)} 800 ${X(k, 66)} 960L${X(k, 122)} 900C${X(k, 190)} 810 ${X(k, 206)} 720 ${X(k, 172)} 650Z`; return p(lapel, lin([[0, '#5d4358'], [1, '#1d121f']])) + ink([[X(k, 92), 650], [X(k, 124), 730], [X(k, 104), 850], [X(k, 66), 960]].map((q) => q.join()).join(' '), 5) + l(`M${X(k, 170)} 660C${X(k, 196)} 730 ${X(k, 176)} 820 ${X(k, 122)} 896`, '#d9a866', 4, 0, 0.75); });

  // Neck, cravat, raised collar
  s += p('M362 560V680C400 710 460 710 498 680V560Z', lin([[0, '#6b3c28'], [1, '#a5684a']])) + e(430, 610, 70, 34, '#2a120b', 8, 0.85);
  s += p('M350 640C390 676 470 676 510 640L524 700C500 726 476 730 466 736L486 800L430 836L376 800L394 736C384 730 360 726 336 700Z', lin([[0, '#f4ead6'], [0.6, '#c4b496'], [1, '#77684f']])) + ink('350,642 392,674 430,680 470,674 510,642', 4) + ink('394,738 408,724 430,720 454,724 466,738', 4) + ink('412,742 402,780 410,812', 3, 0.7) + ink('444,742 454,782 446,814', 3, 0.7) + ink('394,738 378,800 430,836 484,800 466,738', 4);
  s += e(430, 726, 19, 23, '#3d2408') + e(430, 726, 15, 19, rad([[0, '#c9fff0'], [0.4, '#2fae92'], [1, '#07382f']], 'cx=".36" cy=".28"')) + e(425, 718, 4, 5, '#fff', 0, 0.95);
  s += both((k) => { const collar = `M${X(k, 84)} 676C${X(k, 100)} 628 ${X(k, 118)} 590 ${X(k, 146)} 540C${X(k, 180)} 580 ${X(k, 200)} 640 ${X(k, 186)} 700C${X(k, 150)} 716 ${X(k, 110)} 706 ${X(k, 84)} 676Z`; return p(collar, lin([[0, '#6a4c64'], [0.5, '#3a283a'], [1, '#1b111c']])) + ink([[X(k, 84), 676], [X(k, 104), 616], [X(k, 146), 540], [X(k, 186), 604], [X(k, 188), 698]].map((q) => q.join()).join(' '), 5) + l(`M${X(k, 150)} 556C${X(k, 180)} 600 ${X(k, 190)} 650 ${X(k, 180)} 692`, '#7fe0dc', 5, 2, 0.8); });

  // Hair behind the head
  s += p('M430 196C330 188 282 262 284 356C284 430 300 500 330 560L350 470L510 470L530 560C560 500 576 430 576 356C578 262 530 188 430 196Z', lin([[0, '#75747e'], [1, '#2b2a33']]));
  // Ears
  s += both((k) => p(`M${X(k, 116)} 396C${X(k, 144)} 376 ${X(k, 152)} 412 ${X(k, 140)} 448C${X(k, 134)} 472 ${X(k, 118)} 476 ${X(k, 112)} 462Z`, k > 0 ? '#b4714f' : '#cf8c66') + ink([[X(k, 118), 396], [X(k, 142), 386], [X(k, 146), 424], [X(k, 134), 466], [X(k, 114), 466]].map((q) => q.join()).join(' '), 4) + l(`M${X(k, 124)} 410C${X(k, 138)} 408 ${X(k, 134)} 438 ${X(k, 122)} 448`, '#6a3420', 4, 2, 0.8));

  // Head
  const face = 'M430 232C346 232 314 296 314 376C314 424 318 466 332 502C346 540 380 580 408 598C420 606 440 606 452 598C480 580 514 540 528 502C542 466 546 424 546 376C546 296 514 232 430 232Z';
  s += p(face, lin([[0, '#c98a66'], [0.45, '#dda07a'], [1, '#c07f5c']]));
  s += clipTo(face, [
    // big soft forms: temples, eye sockets, cheek hollows, underside of the nose
    e(536, 420, 58, 190, '#6d3626', 16, 0.8), e(318, 430, 26, 170, '#8a4a33', 16, 0.6), e(430, 236, 130, 44, '#5a2d20', 16, 0.65),
    p('M340 386C356 362 402 362 414 392C410 424 352 426 340 386Z', '#7d4331', 8, 0.72), p('M446 392C458 362 504 362 520 386C508 426 450 424 446 392Z', '#6d3728', 8, 0.8),
    p('M338 470C356 484 372 520 384 562L340 540Z', '#7d4331', 8, 0.65), p('M522 470C504 484 488 520 476 562L524 540Z', '#5f2d20', 8, 0.8),
    e(372, 456, 30, 17, '#f7c79c', 8, 0.75), e(482, 456, 24, 15, '#e8ae84', 8, 0.6), e(410, 300, 54, 30, '#f3c29a', 16, 0.7),
    p('M432 372C440 420 452 446 462 468C450 486 436 486 430 486Z', '#8a4a35', 4, 0.75), p('M420 372C416 420 414 446 418 470C426 476 432 474 434 466C434 430 432 400 428 372Z', '#f6c79f', 4, 0.85), e(428, 470, 11, 9, '#ffe0c0', 4, 0.85), e(430, 496, 30, 8, '#7a3d2b', 4, 0.75),
    // warm bounce from the candles
    e(322, 540, 40, 70, '#ff9a4a', 16, 0.35),
  ].join(''));
  // Nose, drawn with only the lines a portrait needs
  s += ink('444,380 446,420 458,452 468,470 460,488 448,486', 4, 0.85) + ink('402,488 394,474 402,458', 3.4, 0.8) + ink('410,490 420,484 430,492 442,484 450,490', 3.4, 0.9) + e(415, 487, 6, 3.4, '#3a150d', 2, 0.9) + e(445, 487, 6, 3.4, '#3a150d', 2, 0.9);

  // Eyes: whites, iris, lids and lashes
  for (const k of [-1, 1]) {
    const cx = X(k, 52), white = `M${cx - 33} 397C${cx - 18} 386 ${cx + 16} 384 ${cx + 33} 395C${cx + 18} 410 ${cx - 16} 412 ${cx - 33} 397Z`;
    s += p(white, '#ece0d0') + clipTo(white, e(cx, 380, 40, 13, '#5a3a38', 4, 0.8) + e(cx + 1, 394, 15.5, 16.5, '#16302f') + e(cx + 1, 395, 13.5, 14.5, rad([[0, '#0b1c1c'], [0.34, '#0d2a2a'], [0.42, '#2f8f86'], [0.8, '#7fe3cb'], [1, '#1c4a47']], 'cx=".5" cy=".6"')) + e(cx + 1, 394, 6, 6.4, '#050808') + e(cx - 4, 387, 4.6, 4.2, '#ffffff') + e(cx + 7, 402, 2.4, 2, '#ffe2b0', 0, 0.9));
    s += ink(`${cx - 36},399 ${cx - 18},387 ${cx + 4},383 ${cx + 22},387 ${cx + 37},397`, 6.5) + ink(`${cx - 26},404 ${cx},412 ${cx + 26},404`, 2.6, 0.7) + ink(`${cx - 32},390 ${cx - 6},372 ${cx + 30},382`, 2.8, 0.75) + ink(`${cx - 24},418 ${cx},427 ${cx + 24},417`, 2.4, 0.4) + ink(`${X(k, 92)},400 ${X(k, 108)},408`, 2.4, 0.5) + ink(`${X(k, 92)},406 ${X(k, 104)},420`, 2.2, 0.4);
    s += p(`M${X(k, 14)} 368C${X(k, 34)} 344 ${X(k, 70)} 334 ${X(k, 104)} 358C${X(k, 76)} 348 ${X(k, 40)} 356 ${X(k, 16)} 376Z`, '#3b3a44') + [...Array(9)].map((_, i) => ink(`${X(k, 18 + i * 9)},${369 - i * 2.6} ${X(k, 28 + i * 9)},${352 - i * 0.6 + (i > 6 ? 4 : 0)}`, 2.4, 0.6, i % 2 ? '#9a99a6' : '#1c1b22')).join('');
  }
  s += ink('420,352 424,366', 2.6, 0.5) + ink('442,352 438,366', 2.6, 0.5) + ink('376,300 430,292 486,302', 2.6, 0.32) + ink('390,320 430,313 472,321', 2.4, 0.28) + ink('388,494 372,520 374,540', 3, 0.5) + ink('472,494 488,520 486,540', 3, 0.55);
  // Old scar across one cheek
  s += l('M484 420L506 480', '#f3c3a4', 5, 2, 0.8) + ink('486,420 508,482', 2.4, 0.6, '#7a2f22');

  // Trimmed silver beard with a knowing half smile
  const beard = 'M326 474C336 498 356 520 380 520C398 508 414 502 430 508C446 502 462 508 480 520C504 520 524 498 534 474C540 530 512 590 474 624C452 646 408 646 386 624C348 590 320 530 326 474Z';
  s += p(beard, lin([[0, '#8d8c97'], [0.5, '#6a6974'], [1, '#34333c']])) + clipTo(beard, e(384, 580, 40, 50, '#c9c8d2', 16, 0.6) + e(500, 570, 34, 70, '#1f1e26', 16, 0.75) + [...Array(80)].map((_, i) => { const t = (i % 40) / 39, x = 332 + t * 196, c = (t - 0.5) * 2, y = 500 + (1 - c * c) * 34 + (i > 39 ? 34 : 0); return l(`M${x} ${y}q${-c * 10 + between(-3, 3)} ${between(16, 26)} ${-c * 26} ${between(36, 56)}`, i % 3 ? '#c4c3cf' : '#25242c', between(1.2, 2.6), 0, 0.55); }).join(''));
  s += p('M388 534C404 525 420 528 430 532C442 527 458 524 478 529C466 550 444 558 428 556C410 556 396 546 388 534Z', '#8d4638') + p('M400 543C420 548 444 547 466 538C456 554 440 557 428 556C416 556 406 550 400 543Z', '#c97f6b', 2, 0.9) + ink('384,533 404,539 430,540 458,536 484,522', 4.2) + ink('404,562 430,568 454,561', 3, 0.55) + ink('484,520 492,514', 4, 0.8);
  s += ink('326,476 324,530 346,588 388,628 430,642 472,628 514,588 536,530 534,476', 4.5, 0.85);
  // Jaw and temple lines, and the cold rim light
  s += ink('314,360 316,430 326,476', 4.5) + ink('546,360 544,430 534,476', 5) + l('M541 330C544 400 540 450 530 500', '#8ff0ea', 6, 2, 0.85) + l('M524 540C512 574 494 604 470 624', '#8ff0ea', 5, 2, 0.6);

  // Silver hair, parted on one side and falling behind the ears in loose locks
  const hair = 'M398 206C350 196 306 222 292 276C274 320 276 380 286 430C282 480 268 520 280 566C300 548 312 510 314 464C310 412 314 372 330 338C348 306 374 284 396 262C420 282 470 276 500 304C528 330 544 366 546 420C546 480 552 520 580 570C592 520 578 476 576 430C586 372 584 310 562 268C536 214 470 190 430 200C420 198 408 200 398 206Z';
  s += p(hair, lin([[0, '#b4b3c0'], [0.5, '#7b7a86'], [1, '#33323c']]));
  const strands = [];
  for (let i = 0; i < 90; i++) {
    const t = i / 89, right = i % 2 === 0, edge = between(0, 1);
    const x1 = right ? 548 + edge * 28 : 312 - edge * 28, y1 = between(420, 560), top = 210 + (1 - edge) * 50;
    const cx = right ? 520 + edge * 62 : 346 - edge * 66;
    strands.push(l(`M${396 + between(-6, 8)} ${between(212, 262)}C${right ? 450 + t * 30 : 370 - t * 20} ${top} ${cx} ${top + 40} ${x1} ${y1}`, ['#26252e', '#efeef8', '#4a4954', '#cfcedb'][i % 4], between(1.4, 3.6), 0, 0.6));
  }
  s += clipTo(hair, e(350, 256, 40, 34, '#ffffff', 16, 0.6) + e(480, 238, 50, 16, '#f4f3fb', 8, 0.6) + e(546, 420, 34, 150, '#1d1c25', 16, 0.6) + strands.join('') + l('M556 262C584 320 578 400 578 470', '#8ff0ea', 8, 4, 0.9));
  s += ink('396,262 356,298 326,342 314,400 314,464 300,530 280,566', 4) + ink('396,262 440,276 496,300 532,346 546,420 552,500 580,570', 4) + ink('280,566 278,500 286,430 278,350 292,276 334,220 398,206', 4) + ink('398,206 460,198 526,226 566,276 582,350 576,430 584,510 580,570', 4);
  s += ink('392,264 372,296 368,330 374,350', 5, 0.9, '#6d6c78') + ink('398,264 380,300 378,326', 2.4, 0.9, '#e4e3ef') + ink('404,266 432,292 440,318', 3.4, 0.8, '#8b8a97');

  // Half-moon spectacles low on the nose
  s += both((k) => l(`M${X(k, 20)} 428C${X(k, 22)} 462 ${X(k, 84)} 462 ${X(k, 88)} 426Z`, '#e6bd6a', 4.5) + p(`M${X(k, 20)} 428C${X(k, 22)} 462 ${X(k, 84)} 462 ${X(k, 88)} 426Z`, '#ffe9b0', 0, 0.16) + l(`M${X(k, 88)} 426L${X(k, 122)} 414`, '#c9963e', 3.5) + l(`M${X(k, 34)} 434l12 16`, '#fff', 4, 2, 0.8)) + l('M410 430C420 420 440 420 450 430', '#e6bd6a', 4.5);
  return s;
}

function pack() {
  reseed(5);
  let s = `<rect width="600" height="840" rx="14" fill="${lin([[0, '#5c1716'], [0.22, '#9c2f28'], [0.5, '#6b1a19'], [0.78, '#8d2a24'], [1, '#3a0c0d']], across)}"/>`;
  s += [...Array(9)].map(() => { const x = between(0, 600); return l(`M${x} ${between(120, 300)}q${between(-60, 60)} ${between(100, 200)} ${between(-30, 30)} ${between(260, 420)}`, rand() > 0.5 ? '#e88a6a' : '#1d0506', between(5, 16), 8, 0.35); }).join('');
  for (const [y, h] of [[0, 104], [776, 64]]) s += `<rect y="${y}" width="600" height="${h}" fill="#000" opacity=".25"/>` + [...Array(38)].map((_, i) => `<rect x="${i * 16}" y="${y}" width="7" height="${h}" fill="${i % 2 ? '#d9715a' : '#240607'}" opacity=".35"/>`).join('') + `<rect y="${y ? y - 3 : y + h - 3}" width="600" height="6" fill="#d9a866" opacity=".75"/>`;
  s += `<rect x="42" y="146" width="516" height="592" rx="10" fill="none" stroke="#d9a866" stroke-width="5"/><rect x="56" y="160" width="488" height="564" rx="6" fill="none" stroke="#d9a866" stroke-width="2" opacity=".7"/>`;
  s += e(300, 440, 196, 196, '#120304', 16, 0.75) + `<circle cx="300" cy="432" r="176" fill="${rad([[0, '#f3cf8c'], [0.45, '#b47e36'], [1, '#48290e']], 'cx=".34" cy=".28" r=".9"')}"/><circle cx="300" cy="432" r="150" fill="${rad([[0, '#4a2411'], [1, '#1b0b06']])}"/>` + [...Array(28)].map((_, i) => { const a = (i / 28) * 6.283; return e(300 + Math.cos(a) * 163, 432 + Math.sin(a) * 163, 5, 5, '#ffe6ae', 0, 0.9); }).join('') + skull(300, 470, 2.15);
  s += p('M0 0H150L330 840H180Z', '#fff', 16, 0.08);
  return `<g>${clipTo('M14 0H586Q600 0 600 14V826Q600 840 586 840H14Q0 840 0 826V14Q0 0 14 0Z', s)}</g>`;
}

const grain = '<filter id="grain"><feTurbulence type="fractalNoise" baseFrequency=".7" numOctaves="2" seed="3"/><feColorMatrix values="0 0 0 0 1 0 0 0 0 .9 0 0 0 0 .8 0 0 0 .5 -.2"/></filter>';
const browser = await chromium.launch();
const page = await browser.newPage();
for (const [name, W, H, body, g] of [['shop', 860, 1520, shop(), true], ['pack', 600, 840, pack(), false]]) {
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
