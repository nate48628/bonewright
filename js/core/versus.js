// The rules of a fight between two players. Both phones hold the same two characters and
// the same moves, and work out the rest by themselves, so they always agree.
//
// The one who made the invite is the host. The fight is kept as the host sees it: "you"
// is the host and "foe" the guest. viewOf turns it around for the guest.
import { CELEBRATIONS } from '../../data/celebrations.js';
import { SLOTS } from '../../data/balance.js';
import { begin, otherSide, SIDES, takeTurn } from './battle.js';
import { yourFighter } from './fighter.js';
import { newGame } from './game.js';
import { healthScale } from './levels.js';
import { secureRandom } from './packs.js';
import { checkSave } from './save.js';
import { strengthOf } from './strength.js';

// ---------- invite codes ----------
const LETTERS = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // none that look alike
export const CODE_LENGTH = 8; // 850 billion codes, so nobody finds a fight by guessing
export const newCode = (random = secureRandom) => Array.from({ length: CODE_LENGTH }, () => LETTERS[Math.floor(random() * LETTERS.length)]).join('');
export const showCode = (code) => `${code.slice(0, 4)}-${code.slice(4)}`;
/** The code in what somebody typed or pasted, which may be the whole invite, or null. */
export function findCode(text) {
  const inLink = /join=([\w-]+)/.exec(text)?.[1];
  const code = (inLink ?? text).toUpperCase().replace(/[^A-Z0-9]/g, '');
  return code.length === CODE_LENGTH && [...code].every((c) => LETTERS.includes(c)) ? code : null;
}

// ---------- players ----------
export const MOST_NAME = 16;
export const tidyName = (name) => String(name ?? '').replace(/[\p{C}\s]+/gu, ' ').trim().slice(0, MOST_NAME).trim() || 'Player';
const newSeed = (random = secureRandom) => Array.from({ length: 16 }, () => Math.floor(random() * 16).toString(16)).join('');

/** Only what the other phone needs: a name, a race and the equipped cards. */
export function packPlayer(state, name) {
  const { race, loadout, companion, passive } = state;
  const keys = [companion, passive, ...SLOTS.flatMap((slot) => [loadout[slot].part, ...loadout[slot].abilities])].filter(Boolean);
  return JSON.stringify({ name: tidyName(name), race, loadout, companion, passive, cards: Object.fromEntries(keys.map((key) => [key, state.cards[key]])), cheer: state.wearing.celebration, seed: newSeed() });
}

/** What another phone sent is checked as strictly as a save. Throws if it is not valid. */
export function readPlayer(text) {
  const data = JSON.parse(text);
  const { race, loadout, companion, passive, cards } = checkSave({ ...newGame(), race: data.race, loadout: data.loadout, companion: data.companion, passive: data.passive, cards: data.cards });
  if (!race || !/^[0-9a-f]{16}$/.test(data.seed)) throw new Error('This player is damaged.');
  const player = { name: tidyName(data.name), race, loadout, companion, passive, cards, seed: data.seed, cheer: Object.hasOwn(CELEBRATIONS, data.cheer ?? '') ? data.cheer : null };
  return { ...player, strength: strengthOf(yourFighter(player)) };
}

// ---------- what a phone says to the other ----------
const isId = (id) => /^[0-9a-f]{16}$/.test(id);
const whole = (n, most) => Number.isInteger(n) && n >= 0 && n <= most;
const isGame = (g) => whole(g.n, 9999) && typeof g.player === 'string' && g.player.length <= 3000 && typeof g.end === 'boolean' && Array.isArray(g.moves) && g.moves.length <= 999 && g.moves.every((m) => whole(m, 99));

/** A page, see js/online/match.js, with nothing in it the game does not expect. Throws if it is not one. */
export function readPage({ id, seq, side, v, at, guest, gone, games, seen }) {
  const good = isId(id) && whole(seq, 1e9) && ['host', 'guest'].includes(side) && typeof v === 'string' && v.length <= 12 && whole(at, 1e14) &&
    (guest === null || isId(guest)) && typeof gone === 'boolean' && Array.isArray(games) && games.length <= 2 && games.every(isGame);
  if (!good) throw new Error('This message is damaged.');
  return { id, seq, side, v, at, guest, gone, games: games.map(({ n, player, moves, end }) => ({ n, player, moves, end })), seen: Object.fromEntries(Object.entries(seen ?? {}).filter(([k, n]) => isId(k) && whole(n, 1e9)).slice(0, 12)) };
}

// ---------- the fight ----------
/** A number from 0 to 1 that both phones get, and that neither player chose. */
export function sharedRoll(seed, n) {
  let h = 0x811c9dc5;
  for (const c of `${seed}:${n}`) h = Math.imul(h ^ c.charCodeAt(0), 0x01000193);
  h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

export function startVersus(host, guest) {
  const all = { you: yourFighter(host), foe: yourFighter(guest) };
  // Health grows with the average strength, as it does against the game's opponents.
  const scale = healthScale((host.strength + guest.strength) / 2);
  for (const side of SIDES) all[side].maxHp = Math.round(all[side].stats.health * scale);
  const seed = host.seed + guest.seed;
  return { all, seed, count: 0, battle: begin({ ties: sharedRoll(seed, 'ties') < 0.5 ? 'you' : 'foe' }, all) };
}

/** Plays the next move on the list. Returns its events, or false if it is not allowed. */
export function playTurn(fight, index) {
  const events = takeTurn(fight.battle, fight.all, index, () => sharedRoll(fight.seed, fight.count));
  if (events) fight.count += 1;
  return events;
}

// ---------- either player's view ----------
const swap = ({ you, foe }) => ({ you: foe, foe: you });
export function viewOf(battle, isHost) {
  if (isHost) return battle;
  const { hp, wait, effects, turn, result } = battle;
  return { ...battle, hp: swap(hp), wait: swap(wait), effects: swap(effects), turn: otherSide(turn), result: result && (result === 'won' ? 'lost' : 'won') };
}
export const allOf = (all, isHost) => (isHost ? all : swap(all));
export const eventsOf = (events, isHost) => (isHost ? events : events.map((e) => ({ ...e, to: otherSide(e.to), ...(e.side ? { side: otherSide(e.side) } : {}) })));
