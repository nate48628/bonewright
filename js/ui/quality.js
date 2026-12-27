// Watches the frame rate, and drops the extra effects for this visit if the
// phone cannot keep up.
import { settings } from '../settings.js';

const listeners = new Set();
export const quality = {
  lite: false,
  fps: 0,
  slowest: 0,
  /** True when nothing should move unless the player moves it. */
  get still() {
    return settings.lowEffects;
  },
  get extras() {
    return !settings.lowEffects && !this.lite;
  },
  onChange: (f) => listeners.add(f),
  apply() {
    document.documentElement.classList.toggle('low-effects', settings.lowEffects);
    document.documentElement.classList.toggle('lite', this.lite);
    for (const f of listeners) f();
  },
};

export function watchFrames(isBusy) {
  let frames = 0, slowest = 0, last = performance.now(), since = last, slowSeconds = 0;
  const reset = () => {
    last = since = performance.now();
    frames = slowest = 0;
  };
  const tick = (now) => {
    requestAnimationFrame(tick);
    frames++;
    slowest = Math.max(slowest, now - last);
    last = now;
    if (now - since < 1000) return;
    quality.fps = Math.round((frames * 1000) / (now - since));
    quality.slowest = Math.round(slowest);
    frames = slowest = 0;
    since = now;
    slowSeconds = quality.fps < 45 && isBusy() ? slowSeconds + 1 : 0;
    if (slowSeconds >= 3 && !quality.lite && !settings.lowEffects) {
      quality.lite = true;
      quality.apply();
    }
  };
  requestAnimationFrame(tick);
  document.addEventListener('visibilitychange', reset);
}
