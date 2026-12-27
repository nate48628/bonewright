import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { CARDS } from '../data/cards.js';
import { RARITIES, SLOT_NAMES } from '../data/theme.js';
import { PART_MULTIPLIER } from '../data/balance.js';

const root = new URL('../', import.meta.url);
const files = (dir) => readdirSync(new URL(dir, root), { recursive: true, withFileTypes: true })
  .filter((f) => f.isFile() && /\.(js|css|svg|png|webp|woff2)$/.test(f.name))
  .map((f) => `${f.parentPath ?? f.path}/${f.name}`.split(`${root.pathname}`).pop().replace(/\/+/g, '/'));

test('every file the game needs is saved for offline play', () => {
  // Run only the two lists at the top of the service worker.
  const source = readFileSync(new URL('sw.js', root), 'utf8').split('self.addEventListener')[0];
  const listed = new Set(new Function(`${source}; return [...CODE, ...MEDIA];`)());
  for (const dir of ['js', 'css', 'data', 'art', 'fonts', 'icons']) {
    for (const file of files(dir)) assert.ok(listed.has(file), `${file} is missing from sw.js`);
  }
  for (const file of listed) assert.ok(existsSync(new URL(file, root)), `sw.js lists ${file}, which does not exist`);
});

test('every card is well formed and its art exists', () => {
  assert.equal(new Set(CARDS.map((c) => c.id)).size, CARDS.length, 'card ids must be unique');
  for (const card of CARDS) {
    assert.ok(RARITIES.some((r) => r.id === card.rarity), card.id);
    assert.ok(existsSync(new URL(card.art.subject, root)) && existsSync(new URL(card.art.background, root)), `${card.id} art`);
    if (card.kind === 'part') assert.ok(card.slot in SLOT_NAMES, card.id);
    else assert.ok(card.slots.length && card.slots.every((s) => s in SLOT_NAMES), card.id);
  }
});

test('the showcase has a body part and an ability for each rarity', () => {
  for (const { id } of RARITIES) {
    for (const kind of ['part', 'ability']) assert.ok(CARDS.some((c) => c.rarity === id && c.kind === kind), `${id} ${kind}`);
  }
});

test('rarities have different icons and rising multipliers', () => {
  assert.equal(new Set(RARITIES.map((r) => r.icon)).size, 5);
  assert.deepEqual(RARITIES.map((r) => PART_MULTIPLIER[r.id]), [1, 1.15, 1.35, 1.6, 2]);
});
