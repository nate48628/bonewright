// Making, sending and accepting invites. It remembers the current fight, so closing the
// game never loses it. Listens for nothing on the screen: js/ui/versus.js shows it.
import { RELAY_URL } from '../../data/online.js';
import { findCode, packPlayer } from '../core/versus.js';
import { settings } from '../settings.js';
import { game } from '../store.js';
import { Match, Problem } from './match.js';
import { createRelay, Offline } from './relay.js';

const KEY = 'bonewright.versus'; // the fight this phone is in: { code, side }
const MADE = 'bonewright.versus.made'; // codes of rooms this phone made, to tidy up later
const relay = RELAY_URL ? createRelay(RELAY_URL) : null;

const read = (key) => {
  try {
    return JSON.parse(localStorage.getItem(key));
  } catch {
    return null;
  }
};
const write = (key, value) => {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Without storage a fight still works, until the game is closed.
  }
};

export const lobby = {
  isOpen: Boolean(relay),
  phase: 'idle', // 'idle', 'busy', 'waiting' for a friend, or 'invited' by one
  match: null,
  invite: null, // { code, host } while invited
  friend: null, // who was asked for a rematch
  text: '', // what it is busy with
  error: '',
  onChange: () => {},
  onReady: () => {}, // both players are there
  onMatch: () => {}, // something changed in a fight that has begun
};

function set(changes) {
  Object.assign(lobby, { error: '' }, changes);
  lobby.onChange();
}

async function busy(text, job) {
  if (lobby.phase === 'busy') return;
  const { phase, invite } = lobby;
  set({ phase: 'busy', text });
  try {
    await job();
  } catch (error) {
    const known = error instanceof Problem || error instanceof Offline;
    if (!known) console.error(error);
    // An invite is only kept when trying again could help.
    const keep = error instanceof Offline && phase === 'invited';
    set({ phase: keep ? 'invited' : 'idle', invite: keep ? invite : null, error: error instanceof Offline ? 'No connection. Check your internet and try again.' : known ? error.message : 'Something went wrong. Try again.' });
  }
}

const me = () => packPlayer(game.state, settings.name);

/** Rooms from earlier fights are removed, except the last: its guest may still be there. */
function tidyUp() {
  const made = read(MADE) ?? [];
  for (const code of made.slice(0, -1)) relay.remove(`rooms/${code}`).catch(() => {});
  write(MADE, made.slice(-1));
}
async function makeRoom() {
  const match = await Match.host(relay, me());
  write(MADE, [...(read(MADE) ?? []), match.code]);
  return match;
}

function enter(match, friend = null) {
  lobby.match?.close();
  write(KEY, { code: match.code, side: match.side });
  set({ match, friend, invite: null, phase: match.isHost ? 'waiting' : 'busy', text: 'Starting the fight…' });
  let begun = false;
  // The match offers itself to the battle screen, which leaves through here.
  match.leave = (rematch) => {
    leave(match);
    if (rematch) askAgain(match);
    return true;
  };
  match.open(() => {
    if (lobby.match !== match) return;
    if (match.fight && !begun) {
      begun = true;
      set({ phase: 'waiting' });
      lobby.onReady(match);
    } else if (begun) lobby.onMatch(match);
    else if (match.problem) {
      leave(match);
      set({ error: match.problem });
    } else lobby.onChange();
  });
}

function leave(match) {
  match.close();
  write(KEY, null);
  set({ phase: 'idle', match: null, friend: null });
}

export const createInvite = () => busy('Making an invite…', async () => {
  tidyUp();
  enter(await makeRoom());
});

export function cancelInvite() {
  const { match } = lobby;
  if (!match) return set({ phase: 'idle', invite: null });
  leave(match);
  (match.isHost ? relay.remove(`rooms/${match.code}`) : match.giveUp()).catch(() => {});
}

/** Looks up what somebody typed, pasted or opened. Your own invite is simply shown again. */
export function openInvite(text) {
  const code = findCode(text);
  if (!relay || code === lobby.match?.code) return lobby.onChange();
  if (!code) return set({ error: 'That is not an invite code. It has 8 letters and numbers, like ABCD-2345.' });
  if (lobby.match) return set({ error: 'Cancel your own invite before joining another.' });
  return busy('Looking for the fight…', async () => {
    const host = await Match.look(relay, code);
    set({ phase: 'invited', invite: { code, host } });
  });
}

export const acceptInvite = () => {
  const { code } = lobby.invite;
  return busy('Joining…', async () => enter(await Match.join(relay, code, me())));
};

/** Whoever asks first makes the new room, and the other one joins it. */
const askAgain = (old) => busy('Setting up a rematch…', async () => {
  let code = old.rematch;
  if (!code) {
    const mine = await makeRoom();
    if (await old.offerRematch(mine.code)) return enter(mine, old.name);
    relay.remove(`rooms/${mine.code}`).catch(() => {});
    code = await relay.get(`rooms/${old.code}/next`);
    if (!code) throw new Problem(`${old.name} has closed the fight. Send a new invite.`);
  }
  enter(await Match.join(relay, code, me()));
});

/** Picks up the fight or invite this phone was in when the game was closed. */
export function resume() {
  const saved = read(KEY);
  if (relay && !game.testMode && saved?.code && ['host', 'guest'].includes(saved.side)) enter(new Match(relay, saved.code, saved.side));
}
