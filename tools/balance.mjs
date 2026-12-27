// Plays thousands of automatic battles to check the balance:  node tools/balance.mjs
//
// 1. Cards: random decks of one rarity fight each other. A card near 50% is fair.
//    Above 60% it is too strong, below 40% too weak.
// 2. Choices: the same deck twice, one side playing thoughtfully and the other
//    always taking the biggest number. Near 50% means choosing does not matter.
// 3. Progress: how often a player beats each opponent after opening some free
//    packs, without using any Legendary.
import { ABILITIES_PER_PART, PART_MULTIPLIER, SLOTS } from '../data/balance.js';
import { CARDS } from '../data/cards.js';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { RARITIES } from '../data/theme.js';
import { act, chooseMove, damageOf, fighters, startBattle } from '../js/core/battle.js';
import { cardOf, keyFor, raceOf } from '../js/core/copies.js';
import { abilityPowerIn, newGame, openPack, partStats, setRace } from '../js/core/game.js';

const FIGHTS = Number(process.argv[2]) || 3000;
const races = Object.keys(RACES), real = [...OPPONENTS];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const percent = (part, whole) => `${Math.round((part / whole) * 100)}%`;

// An opponent whose cards change for every fight.
const dummy = { id: 'dummy', name: 'Dummy', level: 1, cardLevel: 1, attuned: 0, loadout: null, reward: { shards: 0, packs: {} } };
OPPONENTS.push(dummy);

function biggest(battle, all, side) {
  const damage = all[side].moves.map((m, i) => (battle.wait[side][i] ? -1 : damageOf(battle, all, side, m)));
  return damage.indexOf(Math.max(...damage));
}
/** Plays a started battle to the end, and says whether the player won. */
function play(state, yours = chooseMove, theirs = chooseMove) {
  const all = fighters(state);
  for (let i = 0; !state.battle.result && i < 400; i++) {
    const side = state.battle.turn;
    act(state, (side === 'you' ? yours : theirs)(state.battle, all, side));
  }
  return state.battle.result === 'won';
}

function deck(rarity) {
  const pool = CARDS.filter((c) => c.rarity === rarity), used = new Set();
  return Object.fromEntries(shuffled(SLOTS).map((slot) => {
    const cards = [pick(pool.filter((c) => c.slot === slot)).id];
    for (let i = 0; i < ABILITIES_PER_PART; i++) {
      const fits = pool.filter((c) => c.kind === 'ability' && c.slots.includes(slot) && !used.has(c.id));
      if (!fits.length) break;
      cards.push(pick(fits).id);
      used.add(cards.at(-1));
    }
    return [slot, cards];
  }));
}
function duel(mine, theirs, ...players) {
  const state = newGame(races[0]), other = (id) => (id ? keyFor(id, races[1]) : null); // nothing is attuned
  state.race = state.foeRaces.dummy = races[0];
  for (const slot of SLOTS) {
    const [part, a, b] = mine[slot];
    state.loadout[slot] = { part: other(part), abilities: [other(a), other(b)] };
  }
  dummy.loadout = theirs;
  startBattle(state, 'dummy');
  return play(state, ...players);
}

console.log(`1. Cards: win rate over ${FIGHTS} fights for each rarity`);
for (const { id: rarity, name } of RARITIES) {
  const wins = {}, seen = {};
  for (let i = 0; i < FIGHTS; i++) {
    const a = deck(rarity), b = deck(rarity), won = duel(a, b);
    for (const [cards, w] of [[a, won], [b, !won]]) {
      for (const id of Object.values(cards).flat()) {
        seen[id] = (seen[id] ?? 0) + 1;
        wins[id] = (wins[id] ?? 0) + w;
      }
    }
  }
  const list = Object.keys(seen).sort((a, b) => wins[b] / seen[b] - wins[a] / seen[a]);
  console.log(`   ${name}: ${list.map((id) => `${id} ${percent(wins[id], seen[id])}`).join(', ')}`);
}

console.log('\n2. Choices: thoughtful play against the biggest number, with equal decks');
for (const { id: rarity, name } of RARITIES) {
  let won = 0;
  const n = Math.ceil(FIGHTS / 6);
  for (let i = 0; i < n; i++) {
    const cards = deck(rarity);
    won += duel(cards, cards, chooseMove, biggest) + !duel(cards, cards, biggest, chooseMove);
  }
  console.log(`   ${name.padEnd(10)} ${percent(won, n * 2)}`);
}

/** Equips the strongest cards owned, apart from Legendaries. */
function equipBest(state) {
  const keys = Object.keys(state.cards).filter((k) => cardOf(k).rarity !== 'legendary');
  const worth = (key) => {
    const s = partStats(state, key);
    return PART_MULTIPLIER[cardOf(key).rarity] * 60 + s.health + s.attack * 1.5 + s.defense + s.speed * 0.5;
  };
  for (const slot of SLOTS) state.loadout[slot] = { part: keys.filter((k) => cardOf(k).slot === slot).sort((a, b) => worth(b) - worth(a))[0], abilities: [null, null] };
  const used = new Set();
  const places = SLOTS.flatMap((slot) => [0, 1].map((i) => ({ slot, i })));
  while (places.length) {
    let best = null;
    for (const place of places) {
      for (const key of keys) {
        const card = cardOf(key);
        if (card.kind !== 'ability' || !card.slots.includes(place.slot) || used.has(card.id)) continue;
        const value = abilityPowerIn(state, key, place.slot) / (1 + card.cooldown * 0.15);
        if (!best || value > best.value) best = { value, place, key, id: card.id };
      }
    }
    if (!best) return;
    state.loadout[best.place.slot].abilities[best.place.i] = best.key;
    used.add(best.id);
    places.splice(places.indexOf(best.place), 1);
  }
}

console.log('\n3. Progress: chance to win by free packs opened, without Legendaries');
const players = Math.max(10, Math.round(FIGHTS / 100));
for (const packs of [0, 1, 3, 8, 20, 50, 120]) {
  const wins = real.map(() => 0);
  for (let p = 0; p < players; p++) {
    const state = newGame();
    setRace(state, races[p % races.length]);
    for (let i = 0; i < packs; i++) {
      openPack(state);
      state.reveal = null;
    }
    if (packs) {
      const count = (race) => Object.keys(state.cards).filter((k) => raceOf(k) === race).length;
      state.race = [...races].sort((a, b) => count(b) - count(a))[0];
      equipBest(state);
    }
    real.forEach((foe, i) => {
      for (const race of races) {
        state.battle = null;
        state.foeRaces[foe.id] = race;
        startBattle(state, foe.id);
        wins[i] += play(state);
      }
    });
  }
  console.log(`   ${String(packs).padStart(3)} packs: ${real.map((foe, i) => `${foe.name.replace('The ', '')} ${percent(wins[i], players * races.length)}`).join(', ')}`);
}
