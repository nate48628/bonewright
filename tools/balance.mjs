// Plays thousands of automatic battles to check the balance:  node tools/balance.mjs
//
// 1. Cards: random decks of one rarity fight each other. A card near 50% is fair.
//    Above 60% it is too strong, below 40% too weak.
// 2. Choices: the same deck twice, one side playing thoughtfully and the other
//    always taking the biggest number. Near 50% means choosing does not matter.
// 3. Progress: how often a player beats each opponent on level 1 after opening some
//    Standard packs, without using any Legendary or Mythic.
// 4. Levels: whole games, by a player who opens every pack at once and fights anyone
//    who is not hopeless. Shows how long each level takes and how many packs it pays.
//    All numbers are from the middle: half of the games were above, half below.
// 5. Passives: how often a player wins with each against equal opponents, and
//    without one. The two should help about as much.
import { ABILITIES_PER_PART, PART_MULTIPLIER, SLOTS, WINS_EACH } from '../data/balance.js';
import { CARDS } from '../data/cards.js';
import { OPPONENTS } from '../data/opponents.js';
import { RACES } from '../data/races.js';
import { RARITIES } from '../data/theme.js';
import { act, chooseMove, damageOf, fighters, startBattle } from '../js/core/battle.js';
import { equipBest as equipStrongest } from '../js/core/best.js';
import { cardOf, keyFor, raceOf } from '../js/core/copies.js';
import { abilityPowerIn, newGame, openPack, partStats, payment, setRace } from '../js/core/game.js';
import { allRaceStrength, foeBuild, timesBeaten } from '../js/core/levels.js';
import { openPacks } from '../js/core/sets.js';
import { foeStrength, yourStrength } from '../js/core/strength.js';

const FIGHTS = Number(process.argv[2]) || 3000;
/** Opens one Standard pack without paying for it. */
function gift(state) {
  state.packs.standard += 1;
  openPack(state);
  state.reveal = null;
}
const races = Object.keys(RACES), real = [...OPPONENTS];
const pick = (list) => list[Math.floor(Math.random() * list.length)];
const shuffled = (list) => list.map((x) => [Math.random(), x]).sort((a, b) => a[0] - b[0]).map(([, x]) => x);
const percent = (part, whole) => `${Math.round((part / whole) * 100)}%`;

// An opponent whose cards change for every fight.
const dummy = { id: 'dummy', name: 'Dummy', cardLevel: 1, share: 1, attuned: 0, loadouts: [null], reward: { shards: 0, packs: {} } };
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
  state.race = races[0];
  for (const slot of SLOTS) {
    const [part, a, b] = mine[slot];
    state.loadout[slot] = { part: other(part), abilities: [other(a), other(b)] };
  }
  dummy.loadouts[0] = theirs;
  startBattle(state, 'dummy', races[0]);
  return play(state, ...players);
}

console.log(`1. Cards: win rate over ${FIGHTS} fights for each rarity`);
for (const { id: rarity, name } of RARITIES.filter((r) => PART_MULTIPLIER[r.id])) {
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
for (const { id: rarity, name } of RARITIES.filter((r) => PART_MULTIPLIER[r.id])) {
  let won = 0;
  const n = Math.ceil(FIGHTS / 6);
  for (let i = 0; i < n; i++) {
    const cards = deck(rarity);
    won += duel(cards, cards, chooseMove, biggest) + !duel(cards, cards, biggest, chooseMove);
  }
  console.log(`   ${name.padEnd(10)} ${percent(won, n * 2)}`);
}

/** Equips the strongest cards owned, apart from Legendaries and Mythics. */
function equipBest(state) {
  const keys = Object.keys(state.cards).filter((k) => !['legendary', 'mythic'].includes(cardOf(k).rarity));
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

console.log('\n3. Progress: chance to win on level 1 by Standard packs opened, without Legendaries');
const players = Math.max(10, Math.round(FIGHTS / 100));
for (const packs of [0, 1, 3, 8, 20, 50, 120]) {
  const wins = real.map(() => 0);
  for (let p = 0; p < players; p++) {
    const state = newGame();
    setRace(state, races[p % races.length]);
    for (let i = 0; i < packs; i++) gift(state);
    if (packs) {
      const count = (race) => Object.keys(state.cards).filter((k) => raceOf(k) === race).length;
      state.race = [...races].sort((a, b) => count(b) - count(a))[0];
      equipBest(state);
    }
    real.forEach((foe, i) => {
      for (const race of races) {
        state.battle = null;
        state.beaten = {}; // stays on level 1
        startBattle(state, foe.id, race);
        wins[i] += play(state);
      }
    });
  }
  console.log(`   ${String(packs).padStart(3)} packs: ${real.map((foe, i) => `${foe.name} ${percent(wins[i], players * races.length)}`).join(', ')}`);
}

console.log('\n4. Levels: whole games, and the middle of them');
const LEVELS = 5, SECONDS = 15; // for each kind of player
/** About the chance to win at these strengths, as section 3 shows it. */
const hope = (mine, theirs) => 1 / (1 + Math.exp((0.99 - mine / theirs) / 0.085));
OPPONENTS.pop(); // the dummy takes no part in levels
for (const [who, raceFirst] of [['strongest cards', false], ['own race first', true]]) {
  const rows = Array.from({ length: LEVELS }, () => []); // for each level, every game that finished it
  const end = performance.now() + SECONDS * 1000;
  for (let g = 0; performance.now() < end; g++) {
    const state = newGame(races[g % races.length]);
    state.race = races[g % races.length];
    let builds = {}; // finding the best cards is slow, so it is only done after good news
    const as = (race) => {
      state.race = race;
      if (builds[race]) Object.assign(state, structuredClone(builds[race].cards));
      else {
        equipStrongest(state, raceFirst);
        builds[race] = { cards: structuredClone({ loadout: state.loadout, passive: state.passive }), strength: yourStrength(state) };
      }
      return builds[race].strength;
    };
    while (state.level <= LEVELS && performance.now() < end) {
      const { level } = state, row = { fights: 0, wins: 0, rounds: 0, packs: 0 };
      const strengths = real.map((foe) => foeStrength(foe, foeBuild(foe, state.rival)));
      while (state.level === level && performance.now() < end) {
        const type = ['gilded', 'standard'].find((t) => state.packs[t]) ?? (payment(state, 'standard') ? 'standard' : null);
        if (type) {
          if (openPacks(state, type).cards.some((c) => c.isNew || c.raised)) builds = {};
          state.reveal = null;
          row.packs++;
          continue;
        }
        // The weakest opponent with wins left, as the first race that has a chance. If
        // there is none, whoever pays best for the trouble.
        const mine = state.race, at = real.findIndex((foe) => races.some((r) => timesBeaten(state, foe.id, r) < WINS_EACH));
        const race = at >= 0 && races.find((r) => timesBeaten(state, real[at].id, r) < WINS_EACH && hope(as(r), strengths[at]) >= 0.15);
        const worth = race ? [] : real.map((foe, i) => hope(as(mine), strengths[i]) * foe.reward.shards);
        as(race || mine);
        startBattle(state, real[race ? at : worth.indexOf(Math.max(...worth))].id);
        row.wins += play(state);
        row.fights++;
        row.rounds += state.battle.round;
        state.battle = null;
      }
      if (state.level === level) break; // out of time: an unfinished level says nothing
      rows[level - 1].push({ fights: row.fights, won: row.wins / row.fights, rounds: row.rounds / row.fights, packs: row.packs, found: state.found.length, sets: state.sets.length, strength: allRaceStrength(state) });
    }
  }
  console.log(`   ${who}:`);
  rows.forEach((games, i) => {
    const middle = (key) => games.map((g) => g[key]).sort((a, b) => a - b)[games.length >> 1];
    if (games.length) console.log(`     level ${i + 1}: ${middle('fights')} fights of ${middle('rounds').toFixed(1)} rounds, ${percent(middle('won'), 1)} won, ${middle('packs')} packs opened. At its end ${middle('found')} cards found, ${middle('sets')} sets finished, strength ${Math.round(middle('strength'))} (${games.length} games)`);
  });
}

console.log('\n5. Passives: chance to beat opponents matched to the player without one');
for (const packs of [20, 200]) {
  const wins = {};
  const passives = [null, ...CARDS.filter((c) => c.kind === 'passive').map((c) => c.id)];
  for (let p = 0; p < players; p++) {
    const state = newGame();
    setRace(state, races[p % races.length]);
    for (let i = 0; i < packs; i++) gift(state);
    equipBest(state);
    const strength = yourStrength(state);
    for (const id of passives) {
      state.passive = id && keyFor(id, state.race);
      if (id) state.cards[state.passive] = 1;
      for (const foe of real) for (const race of races) {
        Object.assign(state, { battle: null, beaten: {}, rival: Math.round(strength / foe.share) });
        startBattle(state, foe.id, race);
        wins[id] = (wins[id] ?? 0) + play(state);
      }
    }
  }
  console.log(`   ${String(packs).padStart(3)} packs: ${passives.map((id) => `${id ?? 'none'} ${percent(wins[id], players * real.length * races.length)}`).join(', ')}`);
}
