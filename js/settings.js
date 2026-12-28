// Small device preferences. Game progress is saved separately.
const KEY = 'bonewright.settings';
const defaults = {
  lowEffects: matchMedia('(prefers-reduced-motion: reduce)').matches,
  sound: true,
  music: true,
  vibration: true,
  skipAnimations: false,
  name: '', // shown to a friend in multiplayer
};

function read() {
  try {
    return { ...defaults, ...JSON.parse(localStorage.getItem(KEY)) };
  } catch {
    return { ...defaults };
  }
}

export const settings = read();

export function setSetting(name, value) {
  settings[name] = value;
  try {
    localStorage.setItem(KEY, JSON.stringify(settings));
  } catch {
    // Storage can be blocked in private browsing. The setting still works
    // until the page closes.
  }
}
