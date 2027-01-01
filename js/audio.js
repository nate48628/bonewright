// Every sound is made from tones and noise, so there are no audio files.
// Phones only allow sound after a tap: the first one calls wake().
import { startMusic, stopMusic } from './music.js';
import { settings } from './settings.js';

let ctx = null, out = null, noise = null, music = null, mood = 'shop';

export function wake() {
  if (!ctx) {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    out = ctx.createDynamicsCompressor();
    const volume = ctx.createGain();
    volume.gain.value = 0.55;
    out.connect(volume).connect(ctx.destination);
    music = ctx.createGain();
    music.connect(volume);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running' && !document.hidden) ctx.resume().catch(() => {});
  playMusic();
}

// Music would otherwise go on after the game is put away.
document.addEventListener('visibilitychange', () => {
  if (document.hidden) ctx?.suspend().catch(() => {});
  else ctx?.resume().catch(() => {});
});

/** Starts, changes or stops the music to fit the settings and the screen. */
export function playMusic(next = mood) {
  mood = next;
  if (!ctx) return;
  if (settings.sound && settings.music) startMusic(ctx, music, mood);
  else stopMusic();
}
/** Turns the music down for a moment, so a big sound has the room to itself. */
export function hush(seconds) {
  if (!ctx) return;
  const t = ctx.currentTime, { gain } = music;
  gain.cancelScheduledValues(t);
  gain.setTargetAtTime(0.0001, t, 0.15);
  gain.setTargetAtTime(1, t + seconds, 1.2);
}

function envelope(at, attack, hold, peak) {
  const g = ctx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold);
  g.connect(out);
  return g;
}
function tone(freq, { at = 0, hold = 0.4, attack = 0.005, peak = 0.2, type = 'sine', to = freq } = {}) {
  const t = ctx.currentTime + at, o = ctx.createOscillator();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  o.frequency.exponentialRampToValueAtTime(to, t + attack + hold);
  o.connect(envelope(t, attack, hold, peak));
  o.start(t);
  o.stop(t + attack + hold + 0.05);
}
function hiss({ at = 0, hold = 0.2, attack = 0.005, peak = 0.2, from = 2000, to = from, q = 1 } = {}) {
  const t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
  s.buffer = noise;
  f.type = 'bandpass';
  f.Q.value = q;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + attack + hold);
  s.connect(f).connect(envelope(t, attack, hold, peak));
  s.start(t, Math.random());
  s.stop(t + attack + hold + 0.05);
}
/**
 * Thick paper being torn: a dense rush of tiny fibres snapping, quicker towards
 * the end. Each snap is very short and there is no ringing in the low middle:
 * slow, resonant snaps sound like creaking wood instead.
 */
function ripSamples(rate, seconds) {
  const out = new Float32Array(Math.round(rate * seconds));
  let snap = 0, fade = 0, pull = 0.7, goal = 0.8, next = 0, low = 0, peak = 0;
  for (let i = 0; i < out.length; i++) {
    const t = i / out.length;
    if (i >= next) {
      goal = 0.5 + Math.random() * 0.5; // the hand never pulls quite evenly
      next = i + rate * (0.012 + Math.random() * 0.045);
    }
    pull += (goal - pull) * (180 / rate);
    if (Math.random() * rate < (900 + 1800 * t) * pull) {
      snap = Math.max(snap, 0.2 + 0.8 * Math.random() ** 4);
      fade = Math.exp(-1 / (rate * (0.0003 + Math.random() * 0.0016)));
    }
    snap *= fade;
    const n = Math.random() * 2 - 1;
    low += (n - low) * 0.22; // the body of a thick sheet
    const swell = Math.min(1, t / 0.05) * (0.6 + 0.4 * t) * Math.min(1, (1 - t) / 0.18);
    out[i] = (n * (snap + 0.1 * pull) + low * (0.1 + snap * 0.5) * pull) * swell;
    peak = Math.max(peak, Math.abs(out[i]));
  }
  for (let i = 0; i < out.length; i++) out[i] /= peak;
  return out;
}
function rip(seconds, peak, at = 0) {
  const samples = ripSamples(ctx.sampleRate, seconds);
  const buffer = ctx.createBuffer(1, samples.length, ctx.sampleRate);
  buffer.copyToChannel(samples, 0);
  const s = ctx.createBufferSource(), g = ctx.createGain();
  const filter = (type, frequency, Q = 0.7, gain = 0) => {
    const f = ctx.createBiquadFilter();
    f.type = type;
    f.frequency.value = frequency;
    f.Q.value = Q;
    f.gain.value = gain;
    return f;
  };
  const top = filter('lowpass', 6000);
  top.frequency.setValueAtTime(8000, ctx.currentTime);
  top.frequency.linearRampToValueAtTime(12000, ctx.currentTime + seconds);
  s.buffer = buffer;
  g.gain.value = peak;
  s.connect(filter('highpass', 1200)).connect(filter('peaking', 4600, 0.6, 4)).connect(top).connect(g).connect(out);
  s.start(ctx.currentTime + at);
}

const bell = (f, at, peak, hold) => [1, 2.01, 2.76, 5.4].forEach((k, i) => tone(f * k, { at, peak: peak / (i + 1), hold: hold / (i * 0.6 + 1) }));

const SOUNDS = {
  tap: () => hiss({ hold: 0.03, peak: 0.12, from: 3000 }),
  tear: () => rip(0.25, 0.17),
  tearQuick: () => rip(0.15, 0.17),
  tearAll: () => [0.17, 0.14, 0.11].forEach((peak, i) => rip(0.25, peak, i * 0.1)),
  // Packs landing on a pile: higher with each, from 0 to 1, then the last one.
  stack: (t) => { hiss({ hold: 0.05, peak: 0.32, from: 900 + 900 * t, to: 500 }); tone(196 * 2 ** (t * 1.3), { hold: 0.16, peak: 0.1, type: 'triangle' }); },
  stacked: () => { tone(98, { hold: 0.5, peak: 0.45, to: 52 }); [523, 659, 784, 1047].forEach((f, i) => bell(f, 0.03 + i * 0.05, 0.1, 1.1)); },
  common: () => hiss({ hold: 0.07, peak: 0.6, from: 1500, to: 700 }),
  uncommon: () => { hiss({ hold: 0.07, peak: 0.26, from: 1800, to: 800 }); tone(660, { hold: 0.18, peak: 0.08, type: 'triangle' }); },
  rare: () => { hiss({ hold: 0.1, peak: 0.25, from: 2600, to: 900 }); [587, 880, 1175].forEach((f, i) => bell(f, i * 0.08, 0.13, 0.9)); },
  epicRise: () => { tone(82, { hold: 1.7, attack: 0.3, peak: 0.28, type: 'sawtooth', to: 246 }); hiss({ hold: 1.4, attack: 0.5, peak: 0.16, from: 300, to: 4200 }); },
  epic: () => { tone(98, { hold: 1.2, peak: 0.5, to: 49 }); hiss({ hold: 0.5, peak: 0.35, from: 3500, to: 300 }); [440, 523, 659, 880].forEach((f, i) => bell(f, 0.05 + i * 0.11, 0.17, 1.8)); },
  heartbeat: () => { tone(62, { hold: 0.2, peak: 0.8, to: 38 }); tone(58, { at: 0.2, hold: 0.24, peak: 0.6, to: 34 }); },
  legendaryRise: () => { [110, 164.8, 220].forEach((f) => tone(f, { hold: 1.7, attack: 0.9, peak: 0.13, type: 'sawtooth', to: f * 2 })); hiss({ hold: 1.2, attack: 1, peak: 0.22, from: 200, to: 7000 }); },
  legendary: () => {
    tone(73.4, { hold: 2.8, peak: 0.7, to: 36 });
    hiss({ hold: 1.4, peak: 0.4, from: 6000, to: 200 });
    [146.8, 220, 293.7, 370, 440].forEach((f) => tone(f, { at: 0.05, hold: 3.6, attack: 0.25, peak: 0.09, type: 'sawtooth' }));
    [587, 740, 880, 1175, 1480, 1760].forEach((f, i) => bell(f, 0.2 + i * 0.16, 0.18, 2.8));
  },
  // One deep bell in the dark, then a rise that ends in a choir over it.
  toll: () => { bell(98, 0, 0.5, 4.5); tone(49, { hold: 3, peak: 0.5, to: 46 }); },
  mythicRise: () => { [73.4, 110, 146.8, 174.6].forEach((f) => tone(f, { hold: 2.3, attack: 1.5, peak: 0.12, type: 'sawtooth', to: f * 2 })); hiss({ hold: 1.9, attack: 1.7, peak: 0.26, from: 160, to: 8000 }); },
  mythic: () => {
    tone(55, { hold: 3.6, peak: 0.8, to: 27 });
    hiss({ hold: 2, peak: 0.45, from: 7000, to: 160 });
    bell(98, 0, 0.42, 5);
    [146.8, 174.6, 220, 293.7, 349.2, 440].forEach((f) => tone(f, { at: 0.08, hold: 5, attack: 0.4, peak: 0.085, type: 'sawtooth' }));
    [587, 698, 880, 1175, 1397, 1760, 2349].forEach((f, i) => bell(f, 0.5 + i * 0.19, 0.16, 3.4));
  },
  // A god pack: a chord that climbs with quicker and quicker bells, then two great chords.
  godRise: () => {
    [73.4, 110, 146.8, 185].forEach((f) => tone(f, { hold: 1.2, attack: 1.1, peak: 0.12, type: 'sawtooth', to: f * 2 }));
    hiss({ hold: 0.6, attack: 1.7, peak: 0.24, from: 180, to: 8000 });
    [0, 0.3, 0.56, 0.79, 0.99, 1.17, 1.33, 1.47, 1.6, 1.72, 1.83, 1.93, 2.03, 2.12].forEach((at, i) => bell(294 * 2 ** ([0, 2, 4, 7, 9][i % 5] / 12 + Math.floor(i / 5)), at, 0.07 + i * 0.004, 0.7));
  },
  god: () => {
    tone(65.4, { hold: 0.6, peak: 0.7, to: 52 });
    [130.8, 164.8, 196, 261.6, 329.6].forEach((f) => tone(f, { hold: 0.5, attack: 0.03, peak: 0.09, type: 'sawtooth' }));
    [523, 659, 784].forEach((f, i) => bell(f, i * 0.05, 0.16, 0.9));
    tone(73.4, { at: 0.5, hold: 3.6, peak: 0.8, to: 36 });
    hiss({ at: 0.5, hold: 1.8, peak: 0.42, from: 8000, to: 200 });
    [146.8, 185, 220, 293.7, 370, 440].forEach((f) => tone(f, { at: 0.5, hold: 5, attack: 0.12, peak: 0.085, type: 'sawtooth' }));
    [587, 740, 880, 1175, 1480, 1760, 2349].forEach((f, i) => { bell(f, 0.52 + i * 0.1, 0.15, 3); bell(f, 1.9 + i * 0.13, 0.09, 2.6); });
  },
  levelUp: () => { [262, 330, 392, 523, 659, 784].forEach((f, i) => bell(f, i * 0.1, 0.16, 2)); [131, 196, 262].forEach((f) => tone(f, { at: 0.55, hold: 2, attack: 0.1, peak: 0.1, type: 'sawtooth' })); },
  equip: () => { hiss({ hold: 0.06, peak: 0.6, from: 1400 }); tone(294, { hold: 0.16, peak: 0.26, type: 'square', to: 220 }); },
  strike: () => { hiss({ hold: 0.14, peak: 0.95, from: 2400, to: 400 }); tone(380, { hold: 0.09, peak: 0.3, to: 120 }); tone(140, { hold: 0.16, peak: 0.45, to: 55 }); },
  hurt: () => { hiss({ hold: 0.18, peak: 0.85, from: 1300, to: 260 }); tone(260, { hold: 0.14, peak: 0.35, to: 90 }); tone(90, { hold: 0.24, peak: 0.6, to: 40 }); },
  // A companion's strike is lighter.
  nip: () => { hiss({ hold: 0.1, peak: 0.9, from: 3000, to: 700 }); tone(460, { hold: 0.08, peak: 0.36, to: 170 }); tone(150, { hold: 0.12, peak: 0.42, to: 70 }); },
  // Added to a critical hit: a crack, then a bright ring.
  critical: () => { hiss({ hold: 0.07, peak: 1, from: 6200, to: 1500, q: 0.7 }); tone(70, { hold: 0.42, peak: 0.75, to: 32 }); [784, 1175, 1568].forEach((f, i) => bell(f, 0.03 + i * 0.045, 0.15, 0.9)); },
  // On the way, for how an ability attacks (data/attacks.js). hit is when it lands, in seconds.
  swing: (hit) => hiss({ at: hit * 0.45, hold: 0.13, attack: 0.07, peak: 0.42, from: 600, to: 2800, q: 1.4 }),
  hurl: (hit) => { hiss({ at: hit * 0.2, hold: hit * 0.6, attack: 0.08, peak: 0.24, from: 1500, to: 520, q: 1.6 }); tone(520, { at: hit * 0.2, hold: hit * 0.7, attack: 0.05, peak: 0.05, to: 240 }); },
  snap: (hit) => { tone(150, { hold: hit * 0.7, attack: 0.09, peak: 0.14, type: 'sawtooth', to: 74 }); [0, 0.035].forEach((d) => hiss({ at: hit - 0.02 + d, hold: 0.03, peak: 0.6, from: 3200, to: 1700, q: 3 })); },
  wings: (hit) => [0, 1, 2, 3].forEach((i) => hiss({ at: i * hit * 0.23, hold: 0.07, attack: 0.03, peak: 0.34, from: 420, to: 900, q: 1.2 })),
  whoosh: (hit) => { hiss({ at: hit * 0.3, hold: 0.24, attack: 0.12, peak: 0.42, from: 260, to: 1500, q: 0.7 }); tone(120, { at: hit * 0.3, hold: 0.25, attack: 0.1, peak: 0.12, to: 210 }); },
  stare: (hit) => { [220, 223].forEach((f) => tone(f, { hold: 0.22, attack: hit * 0.8, peak: 0.075, type: 'sawtooth', to: f * 3 })); tone(1320, { at: hit * 0.8, hold: 0.3, attack: 0.02, peak: 0.06, to: 1180 }); },
  chime: (hit, pitch) => { bell(pitch, hit * 0.3, 0.2, 1.1); bell(pitch * 1.06, hit * 0.75, 0.12, 0.8); },
  croak: (hit) => [0.3, 0.62].forEach((at) => [0, 0.03, 0.06, 0.09].forEach((d, i) => tone(150 + i * 14, { at: hit * at + d, hold: 0.025, peak: 0.24, type: 'sawtooth', to: 96 }))),
  hex: (hit) => { [233, 277, 330, 392].forEach((f, i) => tone(f, { at: i * hit * 0.16, hold: 0.36, attack: 0.05, peak: 0.075, type: 'triangle', to: f * 1.03 })); hiss({ hold: hit * 0.5, attack: hit * 0.5, peak: 0.08, from: 3000, to: 7000 }); },
  rumble: (hit) => { hiss({ hold: 0.2, attack: hit * 0.8, peak: 0.7, from: 90, to: 240, q: 0.8 }); tone(46, { hold: 0.2, attack: hit * 0.8, peak: 0.34, to: 62 }); },
  // Added to a hit, for what the ability does.
  poison: () => [310, 260, 350, 220].forEach((f, i) => tone(f, { at: 0.04 + i * 0.07, hold: 0.09, peak: 0.13, to: f * 1.7 })),
  burn: () => { hiss({ hold: 0.55, attack: 0.05, peak: 0.42, from: 700, to: 2600, q: 0.6 }); [0.1, 0.19, 0.24, 0.36].forEach((at) => hiss({ at, hold: 0.02, peak: 0.24, from: 4200 })); },
  bleed: () => { hiss({ hold: 0.09, peak: 0.8, from: 5200, to: 2400, q: 2 }); hiss({ at: 0.09, hold: 0.12, peak: 0.6, from: 3800, to: 1300, q: 2 }); },
  slow: () => tone(420, { hold: 0.6, attack: 0.03, peak: 0.16, type: 'triangle', to: 96 }),
  weaken: () => [330, 311, 247].forEach((f, i) => tone(f, { at: i * 0.1, hold: 0.24, attack: 0.02, peak: 0.13, type: 'triangle' })),
  sunder: () => { hiss({ hold: 0.05, peak: 0.8, from: 3400, q: 3 }); [1870, 2630, 3310].forEach((f, i) => tone(f, { at: i * 0.018, hold: 0.26 - i * 0.05, peak: 0.13 })); },
  guard: () => { tone(294, { hold: 0.3, peak: 0.2, type: 'square', to: 288 }); bell(588, 0.01, 0.16, 0.6); },
  tick: () => { hiss({ hold: 0.1, peak: 0.5, from: 1300, to: 520 }); tone(330, { hold: 0.12, peak: 0.18, to: 180 }); },
  fight: () => { tone(65, { hold: 0.9, peak: 0.5, to: 41 }); hiss({ hold: 0.4, peak: 0.6, from: 1100, to: 260 }); bell(392, 0.12, 0.17, 1.8); },
  fell: () => { tone(82, { at: 0.05, hold: 0.5, peak: 0.5, to: 32 }); tone(420, { at: 0.03, hold: 0.22, peak: 0.3, to: 110 }); [0, 0.09, 0.15, 0.24].forEach((at) => hiss({ at, hold: 0.05, peak: 0.9, from: 1700, to: 800, q: 2 })); },
  sell: () => [988, 1319].forEach((f, i) => bell(f, i * 0.09, 0.12, 0.35)),
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, { at: i * 0.07, hold: 0.3, attack: 0.03, peak: 0.1 })),
  win: () => [392, 523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.12, 0.16, 1.4)),
  lose: () => [440, 392, 330, 220].forEach((f, i) => { tone(f, { at: i * 0.22, hold: 0.8, attack: 0.03, peak: 0.17, type: 'triangle' }); tone(f / 2, { at: i * 0.22, hold: 0.7, attack: 0.03, peak: 0.12, type: 'triangle' }); }),
  shards: () => [1318, 1760, 2093].forEach((f, i) => bell(f, i * 0.05, 0.08, 0.4)),
};

export function play(name, ...how) {
  if (!settings.sound || ctx?.state !== 'running') return;
  SOUNDS[name](...how);
}

/** Extra feedback only. iPhones do not support it. */
export function buzz(pattern) {
  // Refused, with a message in the console, until the page has been tapped.
  if (settings.vibration && navigator.userActivation?.hasBeenActive !== false) navigator.vibrate?.(pattern);
}
