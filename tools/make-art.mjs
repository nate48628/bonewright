// Draws the card art in a hand-inked gothic cartoon style and saves it as WebP
// pictures in art/. The rarer the card, the finer the drawing: art-finery.mjs adds the
// silver, gold and gems, art-scenes.mjs has the backgrounds and shine.mjs the light.
// This is NOT a build step: the game only loads the finished pictures. To use
// your own art, replace a file in art/ and do not run this again for that card.
//
//   node tools/make-art.mjs [card-id ...]      (needs Playwright with Chromium)
//   node tools/make-art.mjs --body             the limbs of the player's character,
//                                              cut out from the same drawings
//   node tools/make-art.mjs --pets             the companions as they stand next to it,
//                                              each moving part by itself
import { mkdirSync, writeFileSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { INK, reseed, between, finePaper, paper, pen, form, scratch, blob, spiral, eye, stitches, tree, grave, curlHill, sky, ground } from './ink.mjs';
import { makerArm, oneArm, SUBJECTS, SCENES, TALL } from './art-more.mjs';
import { SCENES as FINE_SCENES } from './art-scenes.mjs';
import { BEHIND, FRONT } from './art-finery.mjs';
import { petOnCard, PETS } from './art-pets.mjs';
import { defs } from './ornament.mjs';
import { SHINE, shine } from './shine.mjs';
import { writeVersion } from './offline.mjs';
import { CARDS } from '../data/cards.js';

const OUT = fileURLToPath(new URL('../art/', import.meta.url));
const body = process.argv.includes('--body'), pets = process.argv.includes('--pets');
const only = process.argv.slice(2).filter((a) => !a.startsWith('--'));
const seedOf = (id) => [...id].reduce((a, c) => a * 31 + c.charCodeAt(0) | 0, 7);
const rarityOf = Object.fromEntries(CARDS.map((c) => [c.id, c.rarity]));
const pictures = [];
/** x, y and size for drawings that would be cut off at a side of their picture. */
const FIT = { 'jester-of-ruin': [12.5, 12.5, 0.95], 'last-sunfall': [0, 25, 1], 'bog-venom': [7.5, 19, 0.97], 'toad-chorus': [1, 5, 0.98], 'chain-lash': [-5, 0, 1] };
/** Rarer cards have fine details over the drawing, and light or more details behind it. */
function subjectOf(id, h, draw) {
  const drawing = draw(), front = FRONT[id]?.() ?? '';
  pictures.push({ name: id, h, front: drawing + front, behind: BEHIND[id]?.() ?? '', light: SHINE[rarityOf[id]], isFine: id in FRONT || id in PETS });
}
const scene = (name, h, svg, isFine = false) => pictures.push({ name, h, front: svg, behind: '', isScene: true, isFine });
/** The cards drawn here. Without a background, theirs is in art-scenes.mjs. */
function card(id, h, background, subject) {
  if (only.length && !only.includes(id)) return;
  if (background) {
    reseed(seedOf(id));
    scene(`${id}-bg`, h, background());
  }
  reseed(seedOf(id) + 1);
  subjectOf(id, h, subject);
}
const place = (inner, x, y, r = 0, s = 1, sy = s) => `<g transform="translate(${x} ${y}) rotate(${r}) scale(${s} ${sy})">${inner}</g>`;
const glow = (x, y, r, c, o = 0.8) => `<radialGradient id="g${x}${y}"><stop offset="0" stop-color="${c}" stop-opacity="${o}"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient><circle cx="${x}" cy="${y}" r="${r}" fill="url(#g${x}${y})"/>`;

// ===== COMMON: bone, ash and soot =====
card('ashen-hood', 500,
  () => sky(500, 500, '#6d675f', '#a59d8d', { moon: [392, 104, 50, '#c9c1ac'] }) + curlHill(90, 470, 0.95, '#6a645b', '#514c45') + tree(438, 450, 92, -0.12, '#1d1a1a') + ground(500, 500, 430, '#4b4640', '#37332f') + grave(60, 446, 0.75, -9, '#8d8677', '#645e54') + grave(452, 460, 0.6, 10, '#8d8677', '#645e54'),
  () => form('250,70 300,64 352,34 402,40 424,78 404,104 380,92 386,72! 352,84 344,128 372,200 384,290 410,390 444,500! 62,500! 98,400 122,300 134,190 178,104', '#6f685d', { shade: '#4c4740', shadeBox: [318, 20, 460, 510], w: 9 }) +
    form('244,142 302,168 326,240 314,330 280,392 246,410 208,390 178,330 168,240 190,170', '#191518', { w: 7 }) +
    form('246,186 292,206 304,262 286,326 262,376 244,388 226,372 204,322 190,258 204,204', '#cfc6b1', { shade: '#a1978a', shadeBox: [262, 180, 310, 390], w: 5 }) +
    eye(221, 262, 27, { px: 5, py: 3 }) + eye(275, 258, 22, { px: -3, py: 4 }) + pen('246,296 240,312 250,314', { w: 3.5 }) + stitches(222, 346, 272, 342, 5) +
    pen('190,228 206,216 222,222', { w: 4 }) + pen('262,216 280,210 296,222', { w: 4 }) +
    pen('150,250 140,340 104,480', { w: 4 }) + pen('176,398 168,440 142,496', { w: 5 }) + pen('306,392 330,440 346,498', { w: 5 }) + pen('200,412 206,456 198,498', { w: 3.5 }) +
    form('238,408 262,404 270,428 252,446 232,432', '#a89c80', { w: 5 }) + pen(spiral(251, 426, 9, 1.4), { w: 3 }) +
    pen('178,128 206,96 246,84', { w: 3, color: '#a99f8d' }) + pen('96,452 116,392', { w: 3, color: '#a99f8d' }) +
    form('130,300 164,288 170,312 136,326', '#8f7f68', { w: 4 }) + stitches(134, 296, 160, 288, 3, 12, 3));

card('rusted-cleave', 500,
  () => sky(500, 500, '#837a6c', '#5d554b', { hatch: '#1b1614', o: 0.4 }) + [90, 190, 300, 408].map((x) => pen(`${x},-10 ${x + 7},150 ${x - 6},330 ${x + 3},510`, { w: 5, o: 0.8 })).join('') + pen('110,-8 112,54 98,86 70,82 68,60', { w: 9 }) + pen('408,-8 404,40 420,70 446,64 446,46', { w: 9 }) + form('-20,424! 180,414 520,428! 520,520! -20,520!', '#4a3b30', { shade: '#30261f', shadeBox: [0, 456, 520, 520], angle: 4 }) + form(blob(120, 462, 52, 12), '#4d1f1b', { w: 4 }),
  () => place(form('-104,-206! -40,-222 72,-198 96,-182! 108,-110 100,-20 72,44! 52,38 40,48 26,38! -58,30! -52,-20 -74,-34! -58,-52 -66,-90! -84,-104 -88,-150', '#98917f', { shade: '#6d675c', shadeBox: [-110, -220, -54, 50], w: 9, angle: 50 }) +
      pen('84,-176 94,-108 86,-24 62,34', { w: 5, color: '#ddd4bd' }) + form(blob(70, -168, 11), '#241d1c', { w: 4 }) +
      eye(-4, -104, 34, { px: 10, py: 9, pupil: 0.26 }) + pen('-46,-132 -8,-150 36,-128', { w: 9 }) + pen('-46,-20 -12,2 24,0 58,-26', { w: 6 }) + [-28, -8, 14, 34].map((x, i) => form(`${x},${-8 + [0, 8, 8, 0][i]}! ${x + 7},${14 + [0, 6, 6, 0][i]}! ${x + 15},${-6 + [2, 8, 4, -6][i]}!`, '#e3dac2', { w: 3, sketch: false })).join('') +
      scratch('40,-70 66,-60 60,-30 36,-40', [20, -80, 80, -20], { color: '#8a4326', gap: 6, w: 4 }) + scratch('-60,-190 -30,-196 -28,-160 -54,-160', [-70, -200, -20, -150], { color: '#8a4326', gap: 6, w: 4 }) +
      form('-52,30! 32,36! 24,64! -46,60!', '#59503f', { w: 7 }) + form('-40,60 16,64 26,130 8,200 -32,202 -44,140', '#5b4030', { shade: '#3d2a20', w: 8 }) + [84, 108, 132, 156, 180].map((y) => pen(`-42,${y + 6} -10,${y + 4} 22,${y - 8}`, { w: 7, color: '#c9b795' })).join('') + form(blob(-10, 218, 28, 24), '#cfc6b1', { w: 6 }) + form(blob(-20, 214, 7, 9), INK, { w: 2, sketch: false }) + form(blob(2, 214, 6, 8), INK, { w: 2, sketch: false }) + stitches(-20, 231, 2, 230, 3, 8, 2.5), 250, 252, 24) +
    pen('60,300 84,392 160,456', { w: 6, o: 0.7 }) + pen('92,300 112,366 168,414', { w: 4, o: 0.6 }) + form('330,300! 340,330 330,350 318,332', '#7a2320', { w: 4 }));

// ===== UNCOMMON: verdigris and brass =====
card('bronze-grasp', 500,
  () => sky(500, 500, '#17352f', '#6f9c7c', { moon: [110, 120, 62, '#dfe0a8'] }) + curlHill(400, 480, 1.05, '#275247', '#17352f', -1) + tree(66, 450, 84, 0.1, '#0c1a17') + ground(500, 500, 424, '#1b3a31', '#0f231e') + grave(418, 448, 0.8, 8, '#7fa38b', '#4a6f5d') + grave(120, 462, 0.6, -10, '#7fa38b', '#4a6f5d'),
  () => {
    const seg = (pts, k) => form(pts, k ? '#b87b36' : '#d49a4c', { shade: '#875324', w: 6 });
    const finger = (x, y, a, s) => place(seg('-15,6! -19,-44 -12,-60 14,-60 19,-42 15,6!', 0) + place(seg('-13,6! -16,-36 -9,-52 12,-50 15,-34 12,6!', 1) + place(form('-11,4! -13,-26 2,-78! 13,-28 11,4!', '#e8d9b0', { shade: '#b39a6a', w: 5 }) + pen('-8,2 9,1', { w: 5 }), 0, -50, -14), 0, -58, -12), x, y, a, s);
    return finger(196, 218, -26, 1) + finger(236, 196, -8, 1.12) + finger(280, 196, 12, 1.08) + finger(318, 222, 32, 0.94) + place(seg('-17,10! -20,-40 -10,-58 14,-54 19,-36 16,10!', 1) + place(form('-13,4! -14,-28 -2,-76! 14,-28 12,4!', '#e8d9b0', { shade: '#b39a6a', w: 5 }), 0, -52, 22), 176, 300, -62, 1.05) +
      form('176,226 220,186 300,184 340,220 344,284 312,338 206,342 170,296', '#c48a40', { shade: '#875324', shadeBox: [284, 180, 350, 350], w: 8 }) +
      eye(256, 264, 40, { white: '#e6eed0', px: -6, py: -8, pupil: 0.3, ring: '#3d2412', bags: false }) + pen('212,250 236,222 278,220 304,246', { w: 5 }) +
      form('204,334 314,332 326,366 192,370', '#e2b265', { w: 7 }) + form('200,366 320,362 346,430 372,512! 138,512! 166,430', '#a96e31', { shade: '#70431c', shadeBox: [290, 360, 380, 512], w: 9 }) +
      pen('178,424 250,442 336,420', { w: 6 }) + pen('160,466 252,486 356,462', { w: 6 }) + [190, 224, 258, 292, 322].map((x, i) => form(blob(x, 398 - Math.abs(i - 2) * -1.5, 6), '#5fa88c', { w: 3, sketch: false })).join('') + pen(spiral(232, 460, 12, 1.6), { w: 3 }) + pen(spiral(288, 458, 12, 1.6, 3, -1), { w: 3 }) + pen('186,408 172,456', { w: 3.5, color: '#f0cd8b' });
  });

card('bog-venom', 500,
  () => sky(500, 500, '#17352f', '#7fa56e', { moon: [396, 110, 58, '#e4e3a4'] }) + tree(58, 420, 104, 0.12, '#0c1a17') + curlHill(420, 440, 0.7, '#2b5a48', '#18382f', -1) + form('-20,380! 120,366 300,384 520,368! 520,520! -20,520!', '#426f4a', { shade: '#26493a', shadeBox: [0, 410, 520, 520], angle: 4, gap: 14 }) + Array.from({ length: 12 }, () => { const x = between(0, 500), h = between(50, 130); return pen(`${x},510 ${x + between(-10, 10)},${500 - h / 2} ${x + between(-30, 30)},${500 - h}`, { w: 7, color: '#0c1a17' }); }).join(''),
  () => pen('248,60 220,34 262,14 236,-12', { w: 7, color: '#c4e07c' }) + pen(spiral(292, 34, 24, 1.8, 2.4), { w: 6, color: '#c4e07c' }) + pen(spiral(196, 44, 18, 1.6, 0.4, -1), { w: 5, color: '#c4e07c' }) +
    form('222,74 270,66 282,92 276,114 228,118 218,98', '#8a6a42', { shade: '#5f4529', w: 6 }) + form('208,112 292,106 296,128 212,136', '#c7ab7a', { w: 6 }) +
    form('222,132! 280,128! 274,176 292,214 366,258 402,340 380,430 312,474 200,478 126,438 98,350 126,266 204,216 226,178', '#35604f', { shade: '#1d4237', shadeBox: [340, 200, 410, 480], w: 10 }) +
    form('112,330 160,314 210,336 270,316 330,334 388,322 392,372 372,428 308,464 202,468 134,430 108,372', '#a6cf4e', { shade: '#6d9b38', shadeBox: [318, 310, 400, 470], w: 5 }) +
    form('250,310 312,322 330,366 316,396 290,404 288,432 214,434 212,406 184,396 172,362 192,322', '#eee3c6', { shade: '#c3b691', shadeBox: [290, 300, 336, 440], w: 7 }) + eye(218, 362, 25, { white: '#1a1516', pupil: 0, bags: false, ring: '#b9ab86' }) + eye(282, 360, 21, { white: '#1a1516', pupil: 0, bags: false, ring: '#b9ab86' }) + form(blob(220, 364, 5), '#d8ff70', { w: 1, sketch: false }) + form(blob(281, 362, 5), '#d8ff70', { w: 1, sketch: false }) + form('250,382! 260,400! 243,401!', INK, { w: 2, sketch: false }) + stitches(222, 418, 282, 416, 6, 14) +
    form(blob(146, 366, 11), '#d9f08c', { w: 4 }) + form(blob(168, 422, 8), '#d9f08c', { w: 4 }) + form(blob(350, 408, 12), '#d9f08c', { w: 4 }) + form(blob(346, 356, 7), '#d9f08c', { w: 3 }) +
    pen('130,312 148,272 196,244', { w: 9, color: '#dcead0' }) + pen('124,340 126,328', { w: 8, color: '#dcead0' }) +
    pen('230,150 196,158 176,190 162,204', { w: 4 }) + place(form('-26,-14! 22,-18! 28,16! -22,20! -34,2!', '#e0cf9f', { w: 5 }) + pen('-12,-6 10,10', { w: 5 }) + pen('12,-8 -10,10', { w: 5 }), 146, 222, -18));

// ===== RARE: storm blue =====
card('stormglass-greaves', 500,
  null,
  () => {
    const boot = (tone) => form('-46,-200! -10,-212 40,-204! 48,-130 32,-40 34,40 40,96 96,124 142,112 166,74 148,50 126,62 134,82! 152,40 182,56 184,104 148,156 84,170 -30,166 -50,150 -36,60 -52,-60 -58,-140', tone, { shade: '#33619a', shadeBox: [6, -210, 60, 110], w: 9 }) +
      pen('-30,-172 -34,-100 -24,-10 -20,80', { w: 8, color: '#e7f4fb' }) + pen('-6,-170! 10,-128! -10,-112! 12,-62! -4,-50! 10,-6!', { w: 6, color: '#f6f3cd' }) +
      form('-60,-206 -10,-226 48,-212 54,-184 -8,-196 -60,-176', '#d7e9f3', { w: 7 }) + [[-20, 0], [40, 1]].map(([y]) => form(`-50,${y} 0,${y + 8} 42,${y - 6} 42,${y + 16} 0,${y + 30} -48,${y + 22}`, '#27364f', { w: 5 }) + form(`-10,${y - 2}! 20,${y - 4}! 22,${y + 32}! -8,${y + 34}!`, '#d8b765', { w: 5 })).join('') +
      pen('-30,140 20,148 90,150', { w: 4 }) + form('-52,150! 84,160! 90,178! -20,176! -22,200! -54,198!', '#27364f', { w: 6 });
    return place(boot('#7ba9d4'), 176, 262, 4, -0.98, 0.98) + place(boot('#8fbbe0'), 322, 268, -2, 0.98);
  });

card('winters-needle', 500,
  null,
  () => {
    const thread = '296,96 372,50 440,92 412,160 340,152 356,106 420,120 466,190 408,250 440,322 380,360 402,420 340,448 300,420 330,392 360,424 330,486';
    const flake = (x, y, r) => [0, 1, 2].map((i) => { const a = i * 1.047 + 0.3; return pen(`${x - Math.cos(a) * r},${y - Math.sin(a) * r} ${x},${y} ${x + Math.cos(a) * r},${y + Math.sin(a) * r}`, { w: 6 }) + pen(`${x - Math.cos(a) * r},${y - Math.sin(a) * r} ${x + Math.cos(a) * r},${y + Math.sin(a) * r}`, { w: 2.5, color: '#f2f8fa' }); }).join('');
    return pen(thread, { w: 13, taper: 0.04 }) + pen(thread, { w: 6, color: '#c43a4a', taper: 0.04, wob: 1 }) +
      place(form('-4,-226 26,-214 40,-170 34,-112 22,40 6,150 -4,262! -16,150 -30,40 -42,-108 -44,-170 -30,-214', '#a8d0ea', { shade: '#5b90c2', shadeBox: [4, -230, 44, 262], w: 9 }) +
        form('-4,-198 14,-186 18,-150 10,-112 -6,-100 -20,-114 -24,-150 -18,-186', '#223a63', { w: 7 }) + pen('-24,-86 -14,40 -8,140', { w: 6, color: '#f4fbff' }) + pen('22,-78! 6,-40! 20,-20! 4,20! 14,44!', { w: 4 }) +
        form('-44,-80 -76,-66 -92,-16! -66,-38 -40,-36', '#d8edf7', { w: 6 }) + form('36,-60 66,-40 74,10! 52,-14 30,-18', '#8dbbdc', { w: 6 }) + form('-30,30 -56,50 -62,90! -44,72 -24,74', '#d8edf7', { w: 5 }), 214, 238, 34) +
      flake(90, 330, 30) + flake(330, 300, 20) + flake(120, 110, 18) + pen('100,470 86,452', { w: 4 }) + pen('128,480 130,456', { w: 4 });
  });

// ===== EPIC: plum, violet and hot candlelight. Subjects leave the frame. =====
card('candle-choir', 500,
  null,
  () => {
    const candle = (x, y, h, lean, mouth) => place(glow(0, -h - 34, 56, '#ff9ac8', 0.7) + form(`-2,${-h - 74} 18,${-h - 40} 14,${-h - 14} 0,${-h - 6} -16,${-h - 16} -17,${-h - 38} -6,${-h - 50}`, '#ff6fb0', { w: 5 }) + form(`-1,${-h - 44} 8,${-h - 26} 0,${-h - 12} -8,${-h - 24}`, '#ffeeb8', { w: 1, sketch: false }) + pen(`0,${-h - 14} 1,${-h + 2}`, { w: 4 }) +
      form(`-21,${-h} 0,${-h - 6} 21,${-h + 1} 23,${-h + 24} 28,${-h + 40} 21,${-h + 46} 21,2 -20,2 -21,${-h + 34} -28,${-h + 26} -23,${-h + 14}`, '#efe3d4', { shade: '#c3a9bd', shadeBox: [8, -h - 8, 30, 4], w: 5, gap: 7 }) +
      form(blob(-9, -h + 22, 5, 6), INK, { w: 1, sketch: false }) + form(blob(8, -h + 21, 4.5, 6), INK, { w: 1, sketch: false }) + form(blob(0, -h + 38, 5, mouth), '#5a1530', { w: 3, sketch: false }), x, y, lean);
    const rib = (y, w, drop, k) => { const d = `252,${y} ${250 + k * w * 0.5},${y - 24} ${250 + k * w},${y + 4} ${250 + k * w * 0.98},${y + drop * 0.7} ${250 + k * w * 0.62},${y + drop} ${250 + k * w * 0.3},${y + drop * 0.92}`; return pen(d, { w: 22, taper: 0.03 }) + pen(d, { w: 13, color: '#e9dbe0', taper: 0.03, wob: 0.8 }) + pen(d, { w: 4, color: '#b596b8', taper: 0.2 }); };
    const ys = [206, 250, 294, 338, 380], ws = [124, 142, 138, 118, 88];
    return '<g transform="translate(27 58) scale(.89)">' + glow(250, 310, 190, '#ff5f9e', 0.75) + form('250,262 276,232 316,250 312,300 278,346 250,380 218,344 186,298 190,250 226,234', '#d8386f', { shade: '#92204f', w: 7 }) + pen('240,240 232,206 246,186', { w: 9 }) + pen('266,238 284,212', { w: 8 }) + eye(250, 292, 25, { px: 3, py: -4, pupil: 0.3, ring: '#6d1740' }) +
      ys.map((y, i) => rib(y, ws[i], 50, 1) + rib(y, ws[i], 50, -1)).join('') +
      [160, 196, 330, 366, 402, 438].map((y, i) => form(`${230 + i},${y} 250,${y - 8} ${272 - i},${y} ${266 - i},${y + 28} ${236 + i},${y + 29}`, '#d9c5d2', { shade: '#a583a8', w: 6 })).join('') +
      [1, -1].map((k) => { const d = `250,164 ${250 + k * 60},132 ${250 + k * 120},150 ${250 + k * 186},122`; return pen(d, { w: 34, taper: 0.02 }) + pen(d, { w: 22, color: '#e9dbe0', taper: 0.02, wob: 1 }); }).join('') + form(blob(438, 124, 27, 24), '#d9c5d2', { shade: '#a583a8', w: 7 }) + form(blob(62, 124, 26, 25), '#d9c5d2', { w: 7 }) +
      candle(66, 102, 58, -9, 7) + candle(128, 138, 84, -4, 10) + candle(190, 134, 54, 3, 5) + candle(250, 146, 96, -2, 11) + candle(312, 132, 58, -4, 6) + candle(374, 138, 88, 5, 9) + candle(434, 102, 52, 10, 7) + '</g>';
  });

card('raven-eclipse', 500,
  null,
  () => {
    const feather = (l, w, f) => form(`0,${-w} ${l * 0.5},${-w * 1.1} ${l * 0.86},${-w * 0.7} ${l},${w * 0.1}! ${l * 0.8},${w * 0.5} ${l * 0.84},${w * 0.9}! ${l * 0.4},${w} 0,${w}`, f, { shade: '#120718', shadeBox: [l * 0.1, 0, l, w * 2], angle: 12, gap: 8, w: 5 }) + pen(`6,0 ${l * 0.85},0`, { w: 2.5, color: '#b78ad0' });
    const wing = () => [...Array(8)].map((_, i) => place(feather([128, 152, 170, 184, 188, 182, 166, 142][i] * between(0.92, 1.05), 18, '#38204e'), 36 + i * 3, 30 - i * 5, 34 - i * 13 + between(-3, 3))).join('') + [...Array(5)].map((_, i) => place(feather(between(84, 112), 16, '#6a4289'), 26, 20 - i * 7, 36 - i * 20)).join('');
    const leg = (x, k) => pen(`${x},352 ${x + 4 * k},392 ${x - 2 * k},428`, { w: 9 }) + pen(`${x - 2 * k},426 ${x - 24},446 ${x - 32},440`, { w: 7 }) + pen(`${x - 2 * k},426 ${x},452`, { w: 7 }) + pen(`${x - 2 * k},426 ${x + 22},444 ${x + 32},438`, { w: 7 });
    return place(wing(), 250, 220) + place(wing(), 250, 220, 0, -1, 1) + leg(232, -1) + leg(272, 1) +
      form('250,150 300,176 322,240 308,310 286,346! 280,336! 268,372! 256,350! 244,378! 232,350! 218,364! 214,336! 194,310 178,246 200,180', '#331c48', { shade: '#1b0c28', shadeBox: [272, 150, 330, 380], w: 8 }) + [[222, 246], [256, 240], [236, 278], [272, 274], [250, 308]].map(([x, y]) => pen(`${x - 14},${y - 6} ${x},${y + 14} ${x + 14},${y - 8}`, { w: 4, color: '#9a6cb8' })).join('') +
      form('174,96 186,62! 200,72! 206,38! 224,58! 238,30! 250,54 296,70 318,112 304,160 262,186 210,178 178,146', '#41265a', { shade: '#231033', shadeBox: [272, 40, 324, 190], w: 8 }) +
      form('192,112 150,104 100,118 62,158! 104,152 152,158 196,150', '#e4ad5e', { shade: '#a86b34', shadeBox: [60, 134, 200, 170], angle: 10, w: 7 }) + pen('88,142 140,132 196,132', { w: 4 }) + pen('156,116 166,120', { w: 4 }) +
      eye(236, 114, 34, { white: '#ffeac0', px: -8, py: 2, pupil: 0.22, ring: '#160820' }) + pen('200,84 232,70 272,84', { w: 8 }) + form(blob(284, 120, 12, 14), '#ffeac0', { w: 4 }) + form(blob(281, 121, 3), INK, { w: 1, sketch: false });
  });

// ===== LEGENDARY: full art, 500 x 700, tarnished gold =====
card('hollow-king', 700,
  null,
  () => {
    const antler = (k) => { const d = [`${250 + k * 70},150 ${250 + k * 132},122 ${250 + k * 168},70 ${250 + k * 150},16`, `${250 + k * 146},108 ${250 + k * 196},96 ${250 + k * 218},50`, `${250 + k * 166},62 ${250 + k * 196},44 ${250 + k * 192},16`, `${250 + k * 120},130 ${250 + k * 170},148 ${250 + k * 212},126`]; return d.map((s, i) => pen(s, { w: i ? 19 : 27, taper: 0.3 })).join('') + d.map((s, i) => pen(s, { w: i ? 10 : 16, color: '#b98848', taper: 0.3, wob: 1 })).join('') + pen(spiral(250 + k * 226, 116, 13, 1.5, k > 0 ? 2 : 1, -k), { w: 7 }); };
    // Pleated collar: one scalloped shape with a fold line per pleat.
    const edge = [];
    for (let i = 0; i <= 10; i++) { const t = i / 10, x = 104 + t * 292, dip = Math.sin(t * 3.1416) * 40; edge.push([x, 410 + dip]); if (i < 10) edge.push([x + 14.6, 434 + dip + between(-3, 5)]); }
    const collar = `${edge.map(([x, y], i) => `${x.toFixed(1)},${y.toFixed(1)}${i % 2 ? '' : '!'}`).join(' ')} 380,376! 300,392 200,392 122,376!`;
    const ruff = form(collar, '#f0e2c2', { shade: '#bfa678', shadeBox: [300, 370, 410, 490], w: 7 }) + edge.filter((_, i) => i % 2 === 0 && i > 0 && i < 20).map(([x, y]) => pen(`${x},${y} ${250 + (x - 250) * 0.72},${396 + (y - 410) * 0.12}`, { w: 4 })).join('');
    return antler(1) + antler(-1) + form('190,400 128,430 54,480 22,560 0,720! 500,720! 480,556 444,478 372,430 310,400', '#6e1f1c', { shade: '#3f0f10', shadeBox: [320, 390, 510, 720], w: 10, gap: 11 }) + pen('150,452 122,560 116,700', { w: 6 }) + pen('356,452 380,560 392,700', { w: 6 }) + pen('100,486 74,580 66,700', { w: 4 }) + pen('250,440 246,560 252,700', { w: 6 }) +
      ruff + form('224,340 276,340 272,400 230,402', '#c9b182', { shade: '#92784a', w: 6 }) +
      form('250,120 316,130 356,176 358,238 334,286 316,300 306,350 280,384 248,392 216,382 192,348 184,300 160,282 142,236 146,174 186,130', '#f1e4c3', { shade: '#c4a970', shadeBox: [300, 110, 364, 396], w: 9, cross: true }) +
      eye(202, 232, 45, { white: '#171013', pupil: 0, bags: true, ring: '#b89a62' }) + eye(298, 228, 37, { white: '#171013', pupil: 0, bags: true, ring: '#b89a62' }) + glow(205, 236, 34, '#ffc23e', 1) + glow(296, 231, 30, '#ffc23e', 1) + form(blob(205, 236, 8), '#fff5cc', { w: 1, sketch: false }) + form(blob(296, 231, 6.5), '#fff5cc', { w: 1, sketch: false }) +
      form('250,268! 264,302! 252,296! 240,304!', INK, { w: 3, sketch: false }) + form('196,326 250,336 306,322 300,352 250,366 206,354', '#231314', { w: 6 }) + [204, 219, 234, 250, 266, 281].map((x, i) => form(`${x},${330 + Math.sin(i / 1.6) * 5}! ${x + 13},${330 + Math.sin((i + 1) / 1.6) * 5}! ${x + 11},${between(342, 350)} ${x + 2},${between(342, 350)}`, '#f6ead0', { w: 3, sketch: false })).join('') + stitches(306, 322, 338, 296, 4, 15) + stitches(196, 326, 168, 300, 4, 15) + pen('268,134! 278,154! 268,166! 280,186!', { w: 4 }) +
      place(form('-122,22! -132,-44! -92,-12! -76,-92! -40,-18! -6,-122! 26,-22! 66,-98! 80,-14! 126,-56! 116,24! 0,38', '#e6b241', { shade: '#9c661f', shadeBox: [44, -120, 130, 40], w: 9 }) + pen('-114,4 0,18 110,4', { w: 4 }) + [[-132, -48, 8], [-76, -98, 10], [-6, -130, 13], [66, -104, 10], [126, -60, 8]].map(([x, y, r]) => form(blob(x, y, r), '#fff0b4', { w: 5 })).join('') + form('0,-26! 17,-2! 0,24! -17,0!', '#c4312b', { w: 5 }) + form(blob(-60, 2, 9), '#c4312b', { w: 4 }) + form(blob(60, 1, 9), '#c4312b', { w: 4 }) + pen('-104,-14 -92,8', { w: 5, color: '#fff0b4' }), 250, 138, -5) +
      form(blob(250, 462, 24, 27), '#e6b241', { shade: '#9c661f', w: 7 }) + pen(spiral(250, 462, 14, 1.8), { w: 4 });
  });

card('last-sunfall', 700,
  null,
  () => {
    const drip = (x, y, l) => form(`${x - 9},${y} ${x + 9},${y} ${x + 7},${y + l * 0.6} ${x},${y + l} ${x - 8},${y + l * 0.6}`, '#fff0b4', { w: 5 });
    return drip(160, 296, 66) + drip(342, 294, 86) + eye(160, 256, 42, { white: '#fff6da', px: 8, py: 14, pupil: 0.2, ring: '#c9662a' }) + eye(340, 252, 37, { white: '#fff6da', px: -7, py: 13, pupil: 0.22, ring: '#c9662a' }) + pen('108,214 144,190 196,206', { w: 11 }) + pen('306,204 346,186 388,208', { w: 11 }) + pen('176,386 212,362 288,360 326,384', { w: 9 }) + pen('168,376 176,392 170,402', { w: 5 }) + pen('334,374 328,390 336,400', { w: 5 }) +
      form('216,176! 284,176! 276,300 284,420 270,560! 248,632! 226,558! 218,420 226,300', '#d9d3c4', { shade: '#7e7c84', shadeBox: [252, 170, 290, 640], w: 10, gap: 11 }) + pen('238,196 240,360 236,540', { w: 5, color: '#ffffff' }) + form('276,330! 262,342! 280,354!', '#3c100e', { w: 3 }) + form('222,452! 236,462! 222,474!', '#3c100e', { w: 3 }) + stitches(218, 232, 282, 228, 5, 20, 5) +
      form('250,138 330,134 396,108 414,72 398,56 384,72! 410,60 438,84 412,146 340,182 250,190 158,184 88,148 62,86 90,58 118,72! 100,58 88,76 106,110 172,136', '#c98d35', { shade: '#7f4d1b', shadeBox: [280, 50, 440, 194], w: 10 }) + pen('112,122 176,154 250,160 320,154', { w: 5, color: '#ffe59c' }) +
      form('232,60! 268,60! 272,140! 228,140!', '#5a1f1b', { w: 8 }) + [76, 94, 112, 130].map((y) => pen(`228,${y + 5} 250,${y + 2} 272,${y - 5}`, { w: 6, color: '#e2b265' })).join('') +
      form('250,-2 282,10 288,38 272,56 230,58 212,40 218,12', '#f1e4c3', { shade: '#c4a970', w: 7 }) + form(blob(237, 28, 9, 10), INK, { w: 2, sketch: false }) + form(blob(265, 27, 8, 9), INK, { w: 2, sketch: false }) + stitches(238, 48, 266, 46, 4, 9, 3) + form('250,140! 272,162! 250,188! 228,164!', '#c4312b', { w: 6 }) +
      pen('238,560 214,590 220,620', { w: 5 }) + form('218,630 250,612 286,628 300,652 204,654', '#1d0607', { w: 6 });
  });

// ===== everything from art-more.mjs =====
for (const [id, draw] of Object.entries(SUBJECTS)) {
  if (only.length && !only.includes(id)) continue;
  reseed(seedOf(id));
  subjectOf(id, TALL.has(id) ? 700 : 500, draw);
}
for (const id of Object.keys(PETS)) {
  if (only.length && !only.includes(id)) continue;
  reseed(seedOf(id) + 1);
  subjectOf(id, rarityOf[id] === 'legendary' ? 700 : 500, () => petOnCard(id, rarityOf[id]));
}
for (const [scenes, isFine] of [[SCENES, false], [FINE_SCENES, true]]) for (const [id, [h, draw]] of Object.entries(scenes)) {
  if (only.length && !only.includes(id)) continue;
  reseed(seedOf(id));
  scene(id, h, draw(), isFine);
}

mkdirSync(OUT + 'small', { recursive: true });
const { chromium } = createRequire(import.meta.url)('playwright');
const browser = await chromium.launch();
const page = await browser.newPage();
await page.addScriptTag({ content: `window.shine = ${shine};` });
const svgOf = (inner, box, w, h, isFine) => (inner ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="${w}" height="${h}"><defs>${isFine ? finePaper : paper}${isFine ? defs(inner) : ''}</defs><g filter="url(#paper)">${inner}</g></svg>` : '');
// Full size for the focused card, and a small copy so grids stay light.
async function bake({ name, h, front, behind, light, isScene, isFine }) {
  const W = isScene ? 720 : 780, H = Math.round((W * h) / 500), box = `0 0 500 ${h}`;
  // A background is a little larger, which hides the rough sides of the paper.
  const [x, y, size] = isScene ? [-12, h * -0.024, 1.048] : FIT[name] ?? [0, 0, 1];
  const layers = [behind, front].map((inner) => svgOf(inner && place(inner, x, y, 0, size), box, W, H, isFine));
  const [big, small] = await page.evaluate(async ([layers, W, H, light]) => {
    const canvas = (w, h) => {
      const c = Object.assign(document.createElement('canvas'), { width: w, height: h }), g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      return [c, g];
    };
    const [all, g] = canvas(W, H);
    for (const [i, svg] of layers.entries()) {
      if (!svg) continue;
      const img = new Image();
      img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
      await img.decode();
      const [layer, l] = canvas(W, H);
      l.drawImage(img, 0, 0, W, H);
      if (i && light) window.shine(l, W, H, W / 500, light, true);
      g.drawImage(layer, 0, 0);
    }
    // Soft edges in steps too small to see make the files a quarter smaller. Steps of 8 show rings.
    const soft = g.getImageData(0, 0, W, H);
    for (let i = 3; i < soft.data.length; i += 4) if (soft.data[i] < 250) soft.data[i] = Math.round(soft.data[i] / 3) * 3;
    g.putImageData(soft, 0, 0);
    return [1, 0.4].map((k) => {
      const [c, s] = canvas(Math.round(W * k), Math.round(H * k));
      s.drawImage(all, 0, 0, c.width, c.height);
      return c.toDataURL('image/webp', 0.74).split(',')[1];
    });
  }, [layers, W, H, light]);
  writeFileSync(`${OUT}${name}.webp`, Buffer.from(big, 'base64'));
  writeFileSync(`${OUT}small/${name}.webp`, Buffer.from(small, 'base64'));
}
// One limb each, trimmed to its edges, so the game can hang it on the figure.
async function limb({ id, slot, art }) {
  const drawn = pictures.find((p) => p.name === art.subject), { light, isFine } = drawn;
  let { h, front: inner } = drawn;
  if (slot === 'arms' && id !== 'bronze-grasp') {
    reseed(seedOf(id));
    inner = oneArm(id === 'hands-of-the-maker' ? makerArm : SUBJECTS[id]);
    h = 500;
  }
  // The king's long robe ends at the shoulders here.
  if (id === 'hollow-king') h = 520;
  // Room on every side, because antlers and horns reach past the card's edge.
  const svg = svgOf(inner, `-60 -60 620 ${h + 60}`, 620, h + 60, isFine);
  const data = await page.evaluate(async ([svg, light]) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const draw = (from, x, y, w, h, k) => {
      const c = Object.assign(document.createElement('canvas'), { width: Math.round(w * k), height: Math.round(h * k) });
      const g = c.getContext('2d', { willReadFrequently: true });
      g.imageSmoothingQuality = 'high';
      g.drawImage(from, x, y, w, h, 0, 0, c.width, c.height);
      return c;
    };
    const all = draw(img, 0, 0, img.width, img.height, 1);
    if (light) window.shine(all.getContext('2d'), all.width, all.height, 1, light, false);
    const px = all.getContext('2d').getImageData(0, 0, all.width, all.height).data;
    let [x1, y1, x2, y2] = [1e9, 1e9, 0, 0];
    for (let y = 0; y < all.height; y++) for (let x = 0; x < all.width; x++) {
      if (px[(y * all.width + x) * 4 + 3] < 110) continue;
      [x1, y1, x2, y2] = [Math.min(x1, x), Math.min(y1, y), Math.max(x2, x), Math.max(y2, y)];
    }
    return draw(all, x1, y1, x2 - x1 + 1, y2 - y1 + 1, 0.8).toDataURL('image/webp', 0.82).split(',')[1];
  }, [svg, light]);
  writeFileSync(`${OUT}body/${id}.webp`, Buffer.from(data, 'base64'));
}
// One part of a companion, in its place in the square they all share, with a little room
// around it, so nothing is cut off where a tail or a flame reaches further.
async function petPart(id, name, draw, finery) {
  const svg = svgOf(draw() + finery(), '-10 -10 520 520', 520, 520, true);
  const data = await page.evaluate(async ([svg, light]) => {
    const img = new Image();
    img.src = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
    await img.decode();
    const all = Object.assign(document.createElement('canvas'), { width: 520, height: 520 }), g = all.getContext('2d', { willReadFrequently: true });
    g.drawImage(img, 0, 0);
    window.shine(g, 520, 520, 1, light, false);
    const c = Object.assign(document.createElement('canvas'), { width: 354, height: 354 }), s = c.getContext('2d');
    s.imageSmoothingQuality = 'high';
    s.drawImage(all, 0, 0, 354, 354);
    return c.toDataURL('image/webp', 0.82).split(',')[1];
  }, [svg, SHINE[rarityOf[id]]]);
  writeFileSync(`${OUT}pet/${id}-${name}.webp`, Buffer.from(data, 'base64'));
}
if (pets) {
  mkdirSync(OUT + 'pet', { recursive: true });
  for (const [id, parts] of Object.entries(PETS)) {
    if (only.length && !only.includes(id)) continue;
    reseed(seedOf(id) + 1);
    for (const part of parts) await petPart(id, ...part);
  }
} else if (body) {
  mkdirSync(OUT + 'body', { recursive: true });
  for (const card of CARDS) if (card.kind === 'part' && (!only.length || only.includes(card.id))) await limb(card);
} else for (const picture of pictures) await bake(picture);
await browser.close();
writeVersion();
const missing = CARDS.filter((c) => !readdirSync(OUT).includes(`${c.id}.webp`)).map((c) => c.id);
if (missing.length) console.log('no picture yet for:', missing.join(', '));
console.log(`Pictures written to ${OUT}${body ? 'body/' : ''}`);
