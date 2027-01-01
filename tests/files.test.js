import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { coreFiles, pictures, version } from '../tools/offline.mjs';
import { CARDS } from '../data/cards.js';
import { FIGURE, FIT } from '../data/body.js';
import { EFFECTS, passiveShort, passiveText } from '../data/effects.js';
import { GAME, RARITIES, SLOT_NAMES } from '../data/theme.js';
import { PART_MULTIPLIER } from '../data/balance.js';
import { RARITY_ORDER } from '../js/core/packs.js';

const root = new URL('../', import.meta.url);
const files = (dir) => readdirSync(new URL(dir, root), { recursive: true }).map((f) => `${dir}/${f}`);

test('every file the game needs is saved for offline play', () => {
  const core = coreFiles();
  const needed = ['js', 'css', 'data', 'fonts', 'icons'].flatMap(files).filter((f) => /\.(js|css|woff2|png)$/.test(f));
  for (const f of needed) assert.ok(core.includes(f), `${f} is missing from sw.js`);
  for (const f of core) assert.ok(existsSync(new URL(f, root)), `sw.js lists ${f}, which does not exist`);
});

// Without this, phones would not notice that something changed.
test('the picture list and the version in sw.js belong to the files as they are now', () => {
  assert.deepEqual(JSON.parse(readFileSync(new URL('art/list.json', root), 'utf8')), pictures(), 'run: node tools/offline.mjs');
  assert.ok(readFileSync(new URL('sw.js', root), 'utf8').includes(`VERSION = '${version()}'`), 'run: node tools/offline.mjs');
});

test('there are 100 parts and abilities, half of each, spread evenly over slots, 12 companions, and 2 Mythic passives', () => {
  const wanted = { common: 32, uncommon: 28, rare: 20, epic: 12, legendary: 8 };
  assert.equal(CARDS.length, 114);
  assert.equal(new Set(CARDS.map((c) => c.id)).size, 114);
  assert.equal(new Set(CARDS.map((c) => c.name)).size, 114);
  assert.deepEqual(['common', 'uncommon', 'rare', 'epic', 'legendary', 'mythic'].map((r) => CARDS.filter((c) => c.kind === 'companion' && c.rarity === r).length), [0, 0, 6, 4, 2, 0], 'companions are Rare or better');
  assert.deepEqual(CARDS.filter((c) => c.rarity === 'mythic').map((c) => [c.kind, c.passive[0]]), [['passive', 'mend'], ['passive', 'might']]);
  assert.ok(CARDS.every((c) => (c.kind === 'passive') === (c.rarity === 'mythic')));
  for (const [rarity, total] of Object.entries(wanted)) {
    const parts = CARDS.filter((c) => c.rarity === rarity && c.kind === 'part');
    assert.equal(parts.length, total / 2, rarity);
    assert.equal(CARDS.filter((c) => c.rarity === rarity && c.kind === 'ability').length, total / 2, rarity);
    const perSlot = Object.keys(SLOT_NAMES).map((s) => parts.filter((c) => c.slot === s).length);
    assert.ok(Math.max(...perSlot) - Math.min(...perSlot) <= 1, `${rarity}: ${perSlot}`);
  }
});

test('every card is well formed and has its pictures', () => {
  for (const c of CARDS) {
    for (const dir of ['', 'small/']) for (const f of [c.art.subject, c.art.background]) assert.ok(existsSync(new URL(`art/${dir}${f}.webp`, root)), `${c.id}: ${dir}${f}`);
    if (c.kind === 'part') assert.ok(existsSync(new URL(`art/body/${c.id}.webp`, root)), `${c.id}: body picture`);
    if (c.kind === 'passive') assert.ok(c.passive[1] > 0 && passiveText(c.passive).includes(`${c.passive[1]}%`) && passiveShort(c.passive), c.id);
    else if (c.kind === 'part') assert.ok(c.slot in SLOT_NAMES && Object.values(c.stats).every((v) => v >= 0), c.id);
    else {
      if (c.kind === 'companion') assert.ok(c.power > 0 && Number.isInteger(c.every) && c.every >= 1 && c.every <= 3 && c.stats.health > 0, c.id);
      else assert.ok(c.slots.length && c.slots.every((s) => s in SLOT_NAMES) && c.power > 0 && c.cooldown >= 0, c.id);
      if (c.effect) assert.ok(c.effect[0] in EFFECTS && !EFFECTS[c.effect[0]](...c.effect.slice(1)).includes('undefined'), c.id);
    }
  }
});

test('rarities have different icons and the agreed multipliers', () => {
  assert.equal(new Set(RARITIES.map((r) => r.icon)).size, 6);
  assert.deepEqual(RARITIES.map((r) => PART_MULTIPLIER[r.id]), [1, 1.15, 1.35, 1.6, 2, undefined]);
  assert.deepEqual(RARITIES.map((r) => r.id), RARITY_ORDER);
});

test('the figure has a place for every slot, and its special cases are real parts', () => {
  assert.deepEqual(Object.keys(FIGURE).sort(), Object.keys(SLOT_NAMES).sort());
  for (const id of Object.keys(FIT)) assert.equal(CARDS.find((c) => c.id === id)?.kind, 'part', id);
});

test('the game has the same name everywhere', () => {
  assert.equal(readFileSync(new URL('index.html', root), 'utf8').split(GAME.title).length, 4);
  const { name, short_name } = JSON.parse(readFileSync(new URL('manifest.webmanifest', root), 'utf8'));
  assert.deepEqual([name, short_name], [GAME.title, GAME.title]);
});
