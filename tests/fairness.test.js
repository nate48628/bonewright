import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CARDS } from '../data/cards.js';
import { baseOf, cardOf, keyFor, raceOf } from '../js/core/copies.js';
import { RACES } from '../data/races.js';
import { PACK_TYPES } from '../data/odds.js';
import { newGame, openPack } from '../js/core/game.js';
import { oddsFor, RARITY_ORDER, rollPack, secureRandom } from '../js/core/packs.js';

const SIMULATED = 1_000_000;

function simulate(type, cards, random) {
  const counts = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0]));
  const races = Object.fromEntries(Object.keys(RACES).map((r) => [r, 0]));
  const each = new Map(CARDS.map((c) => [c.id, 0]));
  for (let i = 0; i < cards / PACK_TYPES[type].size; i++) {
    for (const id of rollPack(type, random)) {
      counts[cardOf(id).rarity]++;
      each.set(baseOf(id), each.get(baseOf(id)) + 1);
      races[raceOf(id)]++;
    }
  }
  return { counts, each, races };
}
// Five standard deviations: a fair roll fails about once in two million checks.
const near = (count, total, p, what) => assert.ok(Math.abs(count - total * p) <= 5 * Math.sqrt(total * p * (1 - p)), `${what}: ${count} of ${total}, expected ${total * p}`);

test('published odds are exact', () => {
  assert.deepEqual(oddsFor('standard'), { common: 0.6499, uncommon: 0.25, rare: 0.085, epic: 0.014, legendary: 0.001, mythic: 0.0001 });
  assert.deepEqual(oddsFor('gilded'), { common: 0, uncommon: 0.699, rare: 0.22, epic: 0.07, legendary: 0.01, mythic: 0.001 });
  for (const t of Object.keys(PACK_TYPES)) assert.ok(Math.abs(Object.values(oddsFor(t)).reduce((a, b) => a + b) - 1) < 1e-12, t);
});

for (const type of Object.keys(PACK_TYPES)) {
  test(`1 million simulated cards match the odds: ${type}`, (t) => {
    const { counts, each, races } = simulate(type, SIMULATED, secureRandom);
    const odds = oddsFor(type);
    for (const r of RARITY_ORDER) near(counts[r], SIMULATED, odds[r], r);
    for (const c of CARDS) near(each.get(c.id), SIMULATED, odds[c.rarity] / CARDS.filter((x) => x.rarity === c.rarity).length, c.id);
    for (const r of Object.keys(RACES)) near(races[r], SIMULATED, 0.2, r);
    t.diagnostic(RARITY_ORDER.map((r) => `${r} ${((counts[r] / SIMULATED) * 100).toFixed(3)}%`).join(', '));
  });
}

test('no hidden luck: long dry spells and collection size change nothing', () => {
  const after = { opened: 0, epics: 0 };
  let dry = 0;
  const s = newGame();
  for (const c of CARDS) for (const r of Object.keys(RACES)) s.cards[keyFor(c.id, r)] = 5;
  for (let i = 0; i < 100_000; i++) {
    s.reveal = null;
    const epics = openPack(s).cards.filter((c) => cardOf(c.id).rarity === 'epic').length;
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

test('a pack can be all Commons, or hold several Mythics', () => {
  assert.ok(rollPack('standard', () => 0.9999).every((id) => cardOf(id).rarity === 'common'));
  assert.ok(rollPack('standard', () => 0).every((id) => cardOf(id).rarity === 'mythic'));
});

test('only test mode can choose rarities', () => {
  const root = new URL('../js/', import.meta.url);
  for (const f of readdirSync(root, { recursive: true })) {
    if (!f.endsWith('.js') || f.startsWith('dev')) continue;
    const code = readFileSync(new URL(f, root), 'utf8');
    assert.ok(!/forced/i.test(code), `js/${f} mentions forced rolls`);
    // The one way in from normal play is the lazily loaded test panel.
    if (f !== 'main.js') assert.ok(!code.includes('dev/'), `js/${f} loads developer code`);
    if (f === 'core/packs.js') continue;
    assert.ok(!/rollRarity|rollCard/.test(code), `js/${f} rolls cards itself`);
    // The music picks its notes by chance, and nothing else.
    if (f !== 'music.js') assert.ok(!code.includes('Math.random() <'), `js/${f} leaves something to chance`);
  }
});

test('a Gilded pack never holds a Common, whatever is rolled', () => {
  for (const at of [0, 0.01, 0.3, 0.5, 0.999999, 1 - Number.EPSILON / 2]) assert.ok(rollPack('gilded', () => at).every((id) => cardOf(id).rarity !== 'common'), `${at}`);
  for (let i = 0; i < 20_000; i++) assert.ok(rollPack('gilded').every((id) => cardOf(id).rarity !== 'common'));
});
