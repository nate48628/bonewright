// Every sound is made from tones and noise, so there are no audio files.
// Phones only allow sound after a tap: the first one calls wake().
import { settings } from './settings.js';

let ctx = null, out = null, noise = null;

export function wake() {
  if (!ctx) {
    const Context = window.AudioContext ?? window.webkitAudioContext;
    if (!Context) return;
    ctx = new Context();
    out = ctx.createDynamicsCompressor();
    const volume = ctx.createGain();
    volume.gain.value = 0.55;
    out.connect(volume).connect(ctx.destination);
    noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
    const data = noise.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (ctx.state !== 'running') ctx.resume().catch(() => {});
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
const bell = (f, at, peak, hold) => [1, 2.01, 2.76, 5.4].forEach((k, i) => tone(f * k, { at, peak: peak / (i + 1), hold: hold / (i * 0.6 + 1) }));

const SOUNDS = {
  tap: () => hiss({ hold: 0.03, peak: 0.12, from: 3000 }),
  tear: () => { hiss({ hold: 0.42, peak: 0.5, from: 900, to: 5200, q: 0.7 }); hiss({ at: 0.3, hold: 0.3, peak: 0.25, from: 400, to: 160 }); },
  common: () => hiss({ hold: 0.07, peak: 0.28, from: 1500, to: 700 }),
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
  equip: () => { hiss({ hold: 0.05, peak: 0.3, from: 1200 }); tone(196, { hold: 0.14, peak: 0.2, type: 'square', to: 147 }); },
  strike: () => { hiss({ hold: 0.12, peak: 0.45, from: 2400, to: 300 }); tone(140, { hold: 0.16, peak: 0.45, to: 55 }); },
  hurt: () => { hiss({ hold: 0.16, peak: 0.4, from: 900, to: 160 }); tone(90, { hold: 0.24, peak: 0.6, to: 40 }); },
  heal: () => [523, 659, 784].forEach((f, i) => tone(f, { at: i * 0.07, hold: 0.3, attack: 0.03, peak: 0.1 })),
  win: () => [392, 523, 659, 784, 1047].forEach((f, i) => bell(f, i * 0.12, 0.16, 1.4)),
  lose: () => [220, 196, 165, 110].forEach((f, i) => tone(f, { at: i * 0.22, hold: 0.7, attack: 0.03, peak: 0.2, type: 'triangle' })),
  shards: () => [1318, 1760, 2093].forEach((f, i) => bell(f, i * 0.05, 0.08, 0.4)),
};

export function play(name) {
  if (!settings.sound || ctx?.state !== 'running') return;
  SOUNDS[name]();
}

/** Extra feedback only. iPhones do not support it. */
export function buzz(pattern) {
  if (settings.vibration) navigator.vibrate?.(pattern);
}
