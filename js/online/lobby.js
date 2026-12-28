// Makes, opens and remembers the fight with a friend this phone is in, so closing the game
// never loses it. js/ui/versus.js shows it.
import { findCode, packPlayer } from '../core/versus.js';
import { settings } from '../settings.js';
import { game } from '../store.js';
import { Match } from './match.js';

const KEY = 'bonewright.versus';
const HERE = String(crypto.getRandomValues(new Uint32Array(1))[0]); // this window of the browser

export const lobby = {
  isOpen: Boolean(globalThis.crypto?.subtle && globalThis.CompressionStream), // browsers only have the lock on https:// addresses
  match: null,
  error: '',
  onChange: () => {},
  onReady: () => {}, // both players are there
  onMatch: () => {}, // something changed in a fight that has begun
};

function write(match) {
  try {
    if (match) localStorage.setItem(KEY, JSON.stringify({ ...match.saved, window: HERE }));
    else localStorage.removeItem(KEY);
  } catch {
    // Without storage a fight still works, until the game is closed.
  }
}
const me = () => packPlayer(game.state, settings.name);

function enter(match) {
  Object.assign(lobby, { match, error: '' });
  // The battle screen leaves through here.
  match.leave = (rematch) => {
    if (rematch) match.again(me());
    else drop(match);
    return true;
  };
  const opened = match.open({
    onSave: () => match.mine && write(match),
    onReady: () => lobby.onReady(match),
    onChange: () => {
      if (lobby.match !== match) return;
      if (match.fight) lobby.onMatch(match);
      else if (match.problem) drop(match, match.problem);
      else lobby.onChange();
    },
  });
  opened.catch(console.error);
  lobby.onChange();
}
function drop(match, error = '') {
  match.quit();
  if (lobby.match !== match) return;
  write(null);
  Object.assign(lobby, { match: null, error });
  lobby.onChange();
}

export function createInvite() {
  const match = new Match({ side: 'host' });
  enter(match);
  match.join(me());
}
export const acceptInvite = () => lobby.match.join(me());
export const cancel = () => lobby.match && drop(lobby.match);

/** Looks up what somebody typed, pasted or opened. Your own invite is simply shown again. */
export function openInvite(text) {
  const code = findCode(text), { match } = lobby;
  if (!lobby.isOpen || (code && code === match?.code)) return lobby.onChange();
  if (match?.mine) lobby.error = 'Cancel your own invite before joining another.';
  else if (!code) lobby.error = 'That is not an invite code. It has 8 letters and numbers, like ABCD-2345.';
  else {
    match?.quit();
    return enter(new Match({ code, side: 'guest' }));
  }
  lobby.onChange();
}

/** Picks up the fight or invite this phone was in when the game was closed. */
export function resume() {
  if (!lobby.isOpen || game.testMode) return;
  // A window nobody looks at would take the fight away from the one in use.
  if (document.hidden) return document.addEventListener('visibilitychange', resume, { once: true });
  let match;
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (lobby.match || !saved?.page?.games.length) return;
    match = new Match(saved);
  } catch {
    return write(null); // not readable
  }
  enter(match);
  if (lobby.match === match) write(match);
}

// The same fight was opened, or left, in another window of this browser.
globalThis.addEventListener?.('storage', (e) => {
  const { match } = lobby;
  if (e.key !== KEY || !match?.mine || (e.newValue && JSON.parse(e.newValue).window === HERE)) return;
  match.release();
  Object.assign(lobby, { match: null, error: match.problem });
  document.addEventListener('visibilitychange', resume, { once: true }); // until this one is used again
  lobby.onMatch(match);
  lobby.onChange();
});
