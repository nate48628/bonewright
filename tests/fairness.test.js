import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { CARDS } from '../data/cards.js';
import { baseOf, cardOf, keyFor, raceOf } from '../js/core/copies.js';
import { RACES } from '../data/races.js';
import { GOD_PACK, PACK_TYPES } from '../data/odds.js';
import { newGame, openPack } from '../js/core/game.js';
import { checkSave } from '../js/core/save.js';
import { gift } from './helpers.js';
import { godPacks, isGodPack, oddsFor, RARITY_ORDER, rollPack, secureRandom } from '../js/core/packs.js';

const SIMULATED = 1_000_000;

/** Opens packs until so many cards are seen. God packs are only counted here. */
function simulate(type, cards, random) {
  const counts = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0]));
  const races = Object.fromEntries(Object.keys(RACES).map((r) => [r, 0]));
  const each = new Map(CARDS.map((c) => [c.id, 0]));
  let gods = 0, packs = 0;
  for (let seen = 0; seen < cards; packs++) {
    const pack = rollPack(type, random);
    if (isGodPack(pack)) {
      gods++;
      continue;
    }
    seen += pack.length;
    for (const id of pack) {
      counts[cardOf(id).rarity]++;
      each.set(baseOf(id), each.get(baseOf(id)) + 1);
      races[raceOf(id)]++;
    }
  }
  return { counts, each, races, gods, packs };
}
// Five standard deviations: a fair roll fails about once in two million checks.
const near = (count, total, p, what) => assert.ok(Math.abs(count - total * p) <= 5 * Math.sqrt(total * p * (1 - p)), `${what}: ${count} of ${total}, expected ${total * p}`);

test('published odds are exact', () => {
  assert.deepEqual(oddsFor('standard'), { common: 0.6499, uncommon: 0.25, rare: 0.085, epic: 0.014, legendary: 0.001, mythic: 0.0001 });
  assert.deepEqual(oddsFor('gilded'), { common: 0, uncommon: 0.699, rare: 0.22, epic: 0.07, legendary: 0.01, mythic: 0.001 });
  assert.deepEqual(GOD_PACK, { chance: 1 / 500, legendaries: 2, odds: { epic: 0.65, legendary: 0.3, mythic: 0.05 } });
  for (const odds of [GOD_PACK.odds, ...Object.keys(PACK_TYPES).map(oddsFor)]) assert.ok(Math.abs(Object.values(odds).reduce((a, b) => a + b) - 1) < 1e-12);
});

for (const type of Object.keys(PACK_TYPES)) {
  test(`1 million simulated cards match the odds: ${type}`, (t) => {
    const { counts, each, races, gods, packs } = simulate(type, SIMULATED, secureRandom);
    const odds = oddsFor(type);
    for (const r of RARITY_ORDER) near(counts[r], SIMULATED, odds[r], r);
    for (const c of CARDS) near(each.get(c.id), SIMULATED, odds[c.rarity] / CARDS.filter((x) => x.rarity === c.rarity).length, c.id);
    for (const r of Object.keys(RACES)) near(races[r], SIMULATED, 0.2, r);
    near(gods, packs, GOD_PACK.chance, 'god packs');
    t.diagnostic(RARITY_ORDER.map((r) => `${r} ${((counts[r] / SIMULATED) * 100).toFixed(3)}%`).join(', '));
  });
}

test('no hidden luck: long dry spells and collection size change nothing', () => {
  const after = { opened: 0, epics: 0 };
  let dry = 0;
  const s = newGame();
  for (const c of CARDS) for (const r of Object.keys(RACES)) s.cards[keyFor(c.id, r)] = 5;
  for (let i = 0; i < 100_000; i++) {
    const pack = gift(s), epics = pack.filter((c) => cardOf(c.id).rarity === 'epic').length;
    s.legends = [];
    if (isGodPack(pack.map((c) => c.id))) continue;
    if (dry >= 15) {
      after.opened += 10;
      after.epics += epics;
    }
    dry = epics ? 0 : dry + 1;
  }
  assert.ok(after.opened > 50_000);
  near(after.epics, after.opened, oddsFor('standard').epic, 'Epics after 15 packs without one');
});

/** Random numbers that begin with these, and are always the last one after them. */
const sequence = (...numbers) => () => (numbers.length > 1 ? numbers.shift() : numbers[0]);
const raritiesOf = (ids) => ids.map((id) => cardOf(id).rarity);

test('a pack can be all Commons, or hold several Mythics', () => {
  assert.ok(raritiesOf(rollPack('standard', () => 0.9999)).every((r) => r === 'common'));
  assert.ok(raritiesOf(rollPack('standard', sequence(0.5, 0))).every((r) => r === 'mythic'));
});

test('a god pack is decided by one roll, and has nothing below Epic and at least 2 Legendaries', () => {
  for (const [type, { size }] of Object.entries(PACK_TYPES)) {
    assert.ok(!isGodPack(rollPack(type, sequence(GOD_PACK.chance, 0.9999))), 'just missed');
    assert.deepEqual(raritiesOf(rollPack(type, sequence(GOD_PACK.chance - 1e-9, 0.9999))), ['legendary', 'legendary', ...Array(size - 2).fill('epic')]);
    assert.deepEqual(raritiesOf(rollPack(type, () => 0)), ['legendary', 'legendary', ...Array(size - 2).fill('mythic')]);
    const counts = Object.fromEntries(RARITY_ORDER.map((r) => [r, 0])), each = new Map(), packs = 40_000;
    for (let i = 0; i < packs; i++) {
      const pack = rollPack(type, ((first) => () => (first ? ((first = false), 0) : secureRandom()))(true));
      assert.ok(pack.length === size && isGodPack(pack));
      for (const id of pack) each.set(id, (each.get(id) ?? 0) + 1);
      // The first two are sure to be Legendary, and the others are rolled.
      for (const r of raritiesOf(pack.slice(2))) counts[r]++;
      assert.deepEqual(raritiesOf(pack.slice(0, 2)), ['legendary', 'legendary']);
    }
    const rolled = packs * (size - 2);
    for (const r of RARITY_ORDER) near(counts[r], rolled, GOD_PACK.odds[r] ?? 0, `${type} ${r}`);
    const copies = CARDS.filter((c) => c.rarity === 'epic').length * Object.keys(RACES).length;
    for (const c of CARDS.filter((x) => x.rarity === 'epic')) for (const race of Object.keys(RACES)) near(each.get(keyFor(c.id, race)) ?? 0, rolled, GOD_PACK.odds.epic / copies, `${c.id} ${race}`);
  }
});

test('a god pack is known by its cards, also among others and after closing the game', () => {
  const of = (...rarities) => rarities.map((r, i) => keyFor(CARDS.filter((c) => c.rarity === r)[i % 2].id, 'orc'));
  assert.ok(isGodPack(of('legendary', 'epic', 'mythic', 'legendary', 'epic')));
  for (const other of [['legendary', 'epic', 'mythic', 'epic', 'epic'], ['legendary', 'legendary', 'rare', 'epic', 'epic']]) assert.ok(!isGodPack(of(...other)));
  const s = newGame(), god = of('legendary', 'epic', 'epic', 'legendary', 'mythic'), plain = of('legendary', 'uncommon', 'rare', 'epic', 'uncommon');
  s.packs.gilded = 4;
  const rolls = [plain, god, plain, god], reveal = openPack(s, 'gilded', { count: 4, roll: () => rolls.shift() });
  assert.deepEqual(godPacks(reveal), [2, 4]);
  assert.deepEqual(s.legends.map((l) => [l.pack, l.god]), [[1, undefined], [2, true], [2, true], [2, true], [3, undefined], [4, true], [4, true], [4, true]]);
  const again = checkSave(structuredClone(s));
  assert.deepEqual(again, s);
  assert.deepEqual(godPacks(again.reveal), [2, 4]);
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
