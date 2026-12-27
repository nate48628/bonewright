import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CARDS, CARD_BY_ID } from '../data/cards.js';
import { PACK_TYPES } from '../data/odds.js';
import { newGame, openPack } from '../js/core/game.js';
import { oddsFor, RARITY_ORDER, rollPack, secureRandom } from '../js/core/packs.js';

const SIMULATED = 1_000_000;

function simulate(type, cards, random) {
  const counts = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0]));
  const each = new Map(CARDS.map((c) => [c.id, 0]));
  for (let i = 0; i < cards / PACK_TYPES[type].size; i++) {
    for (const id of rollPack(type, random)) {
      counts[CARD_BY_ID.get(id).rarity]++;
      each.set(id, each.get(id) + 1);
    }
  }
  return { counts, each };
}
// Five standard deviations: a fair roll fails about once in two million checks.
const near = (count, total, p, what) => assert.ok(Math.abs(count - total * p) < 5 * Math.sqrt(total * p * (1 - p)), `${what}: ${count} of ${total}, expected ${total * p}`);

test('published odds are exact', () => {
  assert.deepEqual(oddsFor('standard'), { common: 0.65, uncommon: 0.25, rare: 0.085, epic: 0.014, legendary: 0.001 });
  assert.deepEqual(oddsFor('gilded'), { common: 0.3, uncommon: 0.4, rare: 0.22, epic: 0.07, legendary: 0.01 });
  for (const t of Object.keys(PACK_TYPES)) assert.ok(Math.abs(Object.values(oddsFor(t)).reduce((a, b) => a + b) - 1) < 1e-12, t);
  const table = { standard: [65, 8.5, 1.4], level3: [62.525, 10.625, 1.75], level4: [60.05, 12.75, 2.1], level5: [55.1, 17, 2.8] };
  for (const [type, [common, rare, epic]] of Object.entries(table)) {
    const o = oddsFor(type);
    for (const [r, want] of Object.entries({ common, uncommon: 25, rare, epic, legendary: 0.1 })) assert.ok(Math.abs(o[r] * 100 - want) < 1e-9, `${type} ${r} ${o[r]}`);
  }
});

for (const type of Object.keys(PACK_TYPES)) {
  test(`1 million simulated cards match the odds: ${type}`, (t) => {
    const { counts, each } = simulate(type, SIMULATED, secureRandom);
    const odds = oddsFor(type);
    for (const r of RARITY_ORDER) near(counts[r], SIMULATED, odds[r], r);
    for (const c of CARDS) near(each.get(c.id), SIMULATED, odds[c.rarity] / CARDS.filter((x) => x.rarity === c.rarity).length, c.id);
    t.diagnostic(RARITY_ORDER.map((r) => `${r} ${((counts[r] / SIMULATED) * 100).toFixed(3)}%`).join(', '));
  });
}

test('no hidden luck: long dry spells and collection size change nothing', () => {
  const after = { opened: 0, epics: 0 };
  let dry = 0;
  const s = newGame();
  for (const c of CARDS) s.cards[c.id] = 5;
  for (let i = 0; i < 100_000; i++) {
    s.reveal = null;
    const epics = openPack(s).cards.filter((c) => CARD_BY_ID.get(c.id).rarity === 'epic').length;
    s.legends = [];
    if (dry >= 15) {
      after.opened += 10;
      after.epics += epics;
    }
    dry = epics ? 0 : dry + 1;
  }
  assert.ok(after.opened > 50_000);
  near(after.epics, after.opened, oddsFor('standard').epic, 'Epics after 15 packs without one');
});

test('a pack can be all Commons, or hold several Legendaries', () => {
  assert.ok(rollPack('standard', () => 0.9999).every((id) => CARD_BY_ID.get(id).rarity === 'common'));
  assert.ok(rollPack('standard', () => 0).every((id) => CARD_BY_ID.get(id).rarity === 'legendary'));
});

test('only test mode can choose rarities', () => {
  const root = new URL('../js/', import.meta.url);
  for (const f of readdirSync(root, { recursive: true })) {
    if (!f.endsWith('.js') || f.startsWith('dev')) continue;
    const code = readFileSync(new URL(f, root), 'utf8');
    assert.ok(!/forced/i.test(code), `js/${f} mentions forced rolls`);
    // The one way in from normal play is the lazily loaded test panel.
    if (f !== 'main.js') assert.ok(!code.includes('dev/'), `js/${f} loads developer code`);
    if (f !== 'core/packs.js') assert.ok(!code.includes('Math.random() <') && !/rollRarity|rollCard/.test(code), `js/${f} rolls cards itself`);
  }
});
