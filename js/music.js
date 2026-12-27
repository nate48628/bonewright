// Background music, composed as it plays: a slow music-box waltz in the shop,
// and a drum with a tense, plucked pattern in battle. No files, and very little work: a few
// notes are planned every half second.
//
// Notes are semitones above the root. Each chord lasts one bar.
const PIECES = {
  shop: {
    beat: 0.62, beats: 3, root: 146.83, // D minor
    chords: [[0, 3, 7], [-4, 0, 3], [-7, -4, 0], [-5, -1, 2], [0, 3, 7], [-2, 2, 5], [-4, 0, 3], [-5, -1, 2]],
    scale: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15],
  },
  fight: {
    beat: 0.42, beats: 4, root: 110, // A minor, with a tense flat second
    chords: [[0, 7, 12], [0, 7, 12], [1, 8, 13], [0, 7, 12], [-4, 3, 8], [-4, 3, 8], [-5, 2, 7], [-5, 2, 8]],
    scale: [0, 1, 3, 5, 7, 8, 11, 12],
  },
};
const AHEAD = 1.2; // seconds planned in advance, enough for a busy moment

let playing = null;

export function startMusic(ctx, out, name) {
  if (playing?.name === name) return;
  stopMusic();
  const piece = PIECES[name], gain = ctx.createGain();
  gain.gain.value = 0.0001;
  gain.gain.setTargetAtTime(name === 'shop' ? 0.95 : 1, ctx.currentTime, 1.2);
  gain.connect(out);
  playing = { name, piece, ctx, gain, next: ctx.currentTime + 0.3, step: 0, at: 4 };
  playing.timer = setInterval(plan, 500);
  plan();
}

export function stopMusic() {
  if (!playing) return;
  const { gain, ctx, timer } = playing;
  clearInterval(timer);
  gain.gain.cancelScheduledValues(ctx.currentTime);
  gain.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.25);
  setTimeout(() => gain.disconnect(), 1500);
  playing = null;
}

function plan() {
  const { ctx, piece } = playing;
  if (ctx.state !== 'running') return;
  // After a pause, carry on from now instead of catching up.
  if (playing.next < ctx.currentTime) playing.next = ctx.currentTime + 0.1;
  while (playing.next < ctx.currentTime + AHEAD) {
    const bar = Math.floor(playing.step / piece.beats), beat = playing.step % piece.beats;
    (playing.name === 'shop' ? waltz : march)(playing.next, beat, piece.chords[bar % piece.chords.length], bar);
    playing.next += piece.beat;
    playing.step += 1;
  }
}

function note(semitones, at, { hold, peak, attack = 0.006, type = 'sine', octave = 0 }) {
  const { ctx, gain, piece } = playing, o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type;
  o.frequency.value = piece.root * 2 ** (semitones / 12 + octave);
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(peak, at + attack);
  g.gain.exponentialRampToValueAtTime(0.0001, at + attack + hold);
  o.connect(g).connect(gain);
  o.start(at);
  o.stop(at + attack + hold + 0.05);
}
/** One tine of a music box: a pure note with a quick bright edge. */
function tine(semitones, at, peak) {
  note(semitones, at, { hold: 1.7, peak, octave: 2 });
  note(semitones + 19, at, { hold: 0.3, peak: peak * 0.3, octave: 2 });
}

/** Wanders to a nearby note, and settles on the chord at the start of a bar. */
function melody(chord, settle) {
  const { scale } = playing.piece;
  playing.at = Math.max(0, Math.min(scale.length - 1, playing.at + Math.round(Math.random() * 4 - 2)));
  if (!settle) return scale[playing.at];
  const near = scale.map((n, i) => [chord.some((c) => (n - c) % 12 === 0) ? Math.abs(i - playing.at) : 99, i]).sort((a, b) => a[0] - b[0])[0][1];
  playing.at = near;
  return scale[near];
}

function waltz(at, beat, chord, bar) {
  if (beat === 0) note(chord[0], at, { hold: 1.6, attack: 0.04, peak: 0.13, type: 'triangle' });
  else for (const n of chord.slice(1)) note(n, at, { hold: 0.55, attack: 0.02, peak: 0.035, type: 'triangle', octave: 1 });
  // The tune rests for the last bar of every four, like a box being rewound.
  if (bar % 4 === 3 ? beat === 0 : beat === 0 || Math.random() < 0.55) tine(melody(chord, beat === 0), at + Math.random() * 0.02, 0.075);
}

function march(at, beat, chord, bar) {
  const drum = (when, peak) => {
    const { ctx, gain } = playing, o = ctx.createOscillator(), g = ctx.createGain();
    // Starts high enough for a phone's small speaker.
    o.frequency.setValueAtTime(330, when);
    o.frequency.exponentialRampToValueAtTime(60, when + 0.12);
    g.gain.setValueAtTime(peak, when);
    g.gain.exponentialRampToValueAtTime(0.0001, when + 0.3);
    o.connect(g).connect(gain);
    o.start(when);
    o.stop(when + 0.32);
  };
  if (beat === 0) {
    drum(at, 0.3);
    for (const n of chord.slice(0, 2)) note(n, at, { hold: 1.8, attack: 0.2, peak: 0.05, type: 'triangle' });
  }
  if (beat === 2) drum(at, 0.19);
  if (beat === 3 && bar % 2) drum(at + playing.piece.beat / 2, 0.15);
  note(chord[beat % 3], at, { hold: 0.26, peak: 0.075, type: 'triangle', octave: 1 });
  if (bar % 4 > 1 && beat % 2 === 0) note(melody(chord, beat === 0), at, { hold: 0.8, attack: 0.03, peak: 0.06, type: 'triangle', octave: 2 });
}
