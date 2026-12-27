// Phone tilt. start() must be called from a tap: iPhones only show the motion
// permission prompt in response to one.
const RANGE = 20; // degrees of phone movement for full effect
const clamp = (v) => Math.max(-1, Math.min(1, v));

export const tilt = { active: false, x: 0, y: 0 };
let base = null;

function onOrientation(e) {
  if (e.beta === null || e.gamma === null) return;
  if (!base) base = { beta: e.beta, gamma: e.gamma };
  const dx = e.gamma - base.gamma;
  const dy = e.beta - base.beta;
  // Gamma jumps when the phone passes vertical, so start again from there.
  if (Math.abs(dx) > 90 || Math.abs(dy) > 90) {
    base = { beta: e.beta, gamma: e.gamma };
    return;
  }
  // Drift towards how the phone is being held now, so the card re-centres.
  base.beta += dy * 0.006;
  base.gamma += dx * 0.006;
  tilt.x = clamp(dx / RANGE);
  tilt.y = clamp(dy / RANGE);
}

/** Resolves to 'on', 'insecure', 'denied' or 'missing'. */
export async function startTilt() {
  if (!window.isSecureContext) return 'insecure';
  if (!('DeviceOrientationEvent' in window)) return 'missing';
  if (typeof DeviceOrientationEvent.requestPermission === 'function') {
    try {
      if ((await DeviceOrientationEvent.requestPermission()) !== 'granted') return 'denied';
    } catch {
      return 'denied';
    }
  }
  base = null;
  window.addEventListener('deviceorientation', onOrientation);
  // Desktops have the event but never send real readings.
  for (let i = 0; i < 15 && !base; i++) await new Promise((r) => setTimeout(r, 100));
  if (!base) {
    stopTilt();
    return 'missing';
  }
  tilt.active = true;
  return 'on';
}

export function stopTilt() {
  window.removeEventListener('deviceorientation', onOrientation);
  Object.assign(tilt, { active: false, x: 0, y: 0 });
}
