// The one place that holds the current game. Every change is made to a copy,
// saved, and only then used, so the screen can never show something that a
// closed app would forget.
import { load, SAVE_KEY, store, TEST_KEY } from './core/save.js';

const TEST_FLAG = 'bonewright.testmode';
const testMode = (() => {
  try {
    return sessionStorage.getItem(TEST_FLAG) === '1';
  } catch {
    return false;
  }
})();
const key = testMode ? TEST_KEY : SAVE_KEY;
const listeners = new Set();

function open() {
  try {
    return load(localStorage, key);
  } catch {
    return null;
  }
}
const opened = open();

export const game = {
  testMode,
  /** Test mode may replace the roll. In normal play this is never read. */
  testRoll: null,
  state: opened?.state ?? load({ getItem: () => null }, key).state,
  problem: opened ? opened.problem : 'blocked',

  onChange: (f) => listeners.add(f),

  /** Runs change(copy) and saves. Returns its result, or null if not saved. */
  commit(change) {
    const next = structuredClone(this.state);
    const result = change(next);
    if (result === null || result === false) return null;
    try {
      store(localStorage, key, next);
    } catch {
      this.onSaveError?.();
      return null;
    }
    this.state = next;
    for (const f of listeners) f();
    return result ?? true;
  },

  replace(state) {
    return this.commit((s) => {
      for (const k of Object.keys(s)) delete s[k];
      Object.assign(s, state);
    });
  },

  setTestMode(on) {
    if (on) sessionStorage.setItem(TEST_FLAG, '1');
    else sessionStorage.removeItem(TEST_FLAG);
    location.reload();
  },
};

// The same game open in two tabs would overwrite itself: follow the newest.
window.addEventListener('storage', (e) => {
  if (e.key === key) location.reload();
});
