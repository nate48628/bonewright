// Makes the printed artwork for the products in the 3D shop, from the game's own
// cards:  node tools/shop-products.mjs <folder>   (then run make-shop-scene.py)
import { readFileSync, mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';
import { CARDS } from '../data/cards.js';
import { GAME } from '../data/theme.js';

const out = process.argv[2];
mkdirSync(out, { recursive: true });
const root = fileURLToPath(new URL('../', import.meta.url));
const { chromium } = createRequire(import.meta.url)('playwright');
const url = (f, type) => `data:${type};base64,${readFileSync(root + f).toString('base64')}`;
const art = (name) => url(`art/${name}.webp`, 'image/webp');
// Eight invented card sets: name, two colours, and which card is on the front.
const SETS = [
  ['Grave Season', '#f28a1c', '#5a1d08'], ['Moonlit Hunt', '#28b6d6', '#0b3357'], ['Bell and Bone', '#6cc03c', '#143f1c'], ['Nightmare Row', '#a04be0', '#260b4d'],
  ['Crimson Court', '#e23a3a', '#4b0910'], ['Clockwork Crypt', '#e2b53a', '#4a3208'], ['Frostbitten', '#9fd4ff', '#1d3c6b'], ['Black Harvest', '#3b3f4c', '#0c0d12'],
];
const stars = CARDS.filter((c) => ['epic', 'legendary', 'rare'].includes(c.rarity));
const page = await (await chromium.launch()).newPage();
const font = `@font-face{font-family:G;src:url(${url('fonts/grenze-gotisch-latin-600-normal.woff2', 'font/woff2')})}*{margin:0;box-sizing:border-box}body{font:600 60px/1 G;color:#fff;text-align:center;overflow:hidden}`;
const shot = async (name, w, h, html, clear = false) => {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<style>${font}</style>${html}`);
  await page.evaluate(() => Promise.all([document.fonts.ready, ...[...document.images].map((i) => i.decode())]));
  await page.screenshot({ path: `${out}/${name}.png`, omitBackground: clear });
};
/** The game's title at this size, or smaller if it would be wider than the room. */
const title = (most, room) => {
  const size = Math.min(most, Math.floor(room / (GAME.title.length * 0.43)));
  return `<div style="font-size:${size}px;-webkit-text-stroke:${size / 7}px #100a12;paint-order:stroke fill;color:#ffe9a8;white-space:nowrap">${GAME.title}</div>`;
};
for (const [i, [name, a, b]] of SETS.entries()) {
  const subject = art(stars[(i * 5 + 2) % stars.length].art.subject);
  const back = `background:radial-gradient(circle at 50% 45%,#fff8,${a} 32%,${b})`;
  await shot(`box${i}`, 640, 440, `<div style="position:relative;width:640px;height:440px;${back};border:12px solid ${b}"><img src="${subject}" style="position:absolute;right:-20px;top:-60px;height:560px"><div style="position:absolute;left:18px;top:26px;text-align:left">${title(84, 420)}<div style="font-size:46px;margin-top:14px;text-shadow:0 3px 0 #000">${name}</div></div><div style="position:absolute;left:18px;bottom:18px;font-size:30px;background:#0009;padding:8px 14px;border-radius:8px">24 booster packs</div></div>`);
  await shot(`side${i}`, 220, 440, `<div style="width:220px;height:440px;background:linear-gradient(${a},${b});position:relative"><div style="position:absolute;left:50%;top:50%;transform:translate(-50%,-50%) rotate(-90deg)">${title(60, 390)}</div></div>`);
  const crimp = (at) => `<div style="position:absolute;${at}:0;left:0;right:0;height:36px;background:repeating-linear-gradient(90deg,#fff7 0 4px,#0006 4px 8px)"></div>`;
  await shot(`pack${i}`, 400, 600, `<div style="position:relative;width:400px;height:600px;overflow:hidden;${back}"><img src="${subject}" style="position:absolute;left:-30px;top:70px;height:600px;width:auto">${crimp('top')}${crimp('bottom')}<div style="position:absolute;top:56px;width:400px">${title(72, 365)}</div><div style="position:absolute;bottom:52px;width:400px;font-size:38px;text-shadow:0 0 8px #000,0 3px 0 #000">${name}</div></div>`);
}
for (const [i, price] of [200, 350, 120, 90, 480, 60].entries()) await shot(`tag${i}`, 360, 160, `<div style="width:360px;height:160px;background:#f4f4f0;color:#111;display:grid;grid-template-columns:120px 1fr;font:700 26px sans-serif"><div style="display:grid;place-items:center;border-right:4px solid #bbb"><div style="width:40px;height:62px;background:#4a9cc4;clip-path:polygon(50% 0,100% 34%,62% 100%,0 58%)"></div></div><div><div style="background:#ffd91f;font-size:70px;padding:6px 0">${price}</div><div style="height:52px;margin:9px 16px;background:repeating-linear-gradient(90deg,#111 0 4px,#fff 4px 7px,#111 7px 9px,#fff 9px 15px)"></div></div></div>`);
await shot('mat', 1400, 700, `<div style="width:1400px;height:700px;background:radial-gradient(circle at 50% 50%,#3a2459,#120a20);border:14px solid #b98b45;position:relative;overflow:hidden"><img src="${art('card-back')}" style="position:absolute;left:470px;top:20px;height:640px;opacity:.5"></div>`);
await page.context().browser().close();
