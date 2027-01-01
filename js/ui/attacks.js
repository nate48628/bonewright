// What attacks look like. Each way to attack moves the ability's own card picture and adds
// small drawings from art/fx/. An effect shows on whoever has it, when it starts and every
// time it hurts or heals. The figures themselves move in body.js, and companions in companion.js.
import { ATTACKS, WAYS } from '../../data/attacks.js';
import { cardOf } from '../core/copies.js';
import { artUrl, el, rarityOf } from './card.js';
import { quality } from './quality.js';

export const DRAWINGS = ['beam', 'bolt', 'bubble', 'claws', 'clod', 'drop', 'dust', 'feather', 'flame', 'flame-blue', 'heart', 'jaw', 'ring', 'shackle', 'shield', 'sigil', 'slash', 'splash-green', 'splash-ink', 'star', 'swirl'];
const drawing = (name) => `art/fx/${name}.webp`;
const pictureOf = ({ key }) => artUrl(cardOf(key).art.subject);

/** How a move attacks: its way, with what its ability changes about it. */
export const lookOf = ({ key }) => {
  const own = key ? ATTACKS[cardOf(key).id] : { way: 'punch' };
  return { ...WAYS[own.way], ...own };
};

let kept = [];
/** Loads what a fight can show, so that nothing has to be fetched in the middle of an attack. */
export function prepare(moves) {
  kept = [...DRAWINGS.map(drawing), ...moves.filter((m) => m.key).map(pictureOf)].map((src) => {
    const img = new Image();
    img.src = src;
    img.decode().catch(() => {});
    return img;
  });
}

/** Phones that struggle get fewer pieces. */
const some = (list) => (quality.lite ? list.slice(0, 2) : list);

/**
 * Everything one attack shows. It is laid out as if the attacker stood on the left, and
 * mirrored as a whole for one on the right. Heights are those of the target, as an attacker
 * is as tall as that, or a companion.
 */
class Scene {
  constructor(stage, from, to, wait = 0) {
    const box = stage.getBoundingClientRect();
    const [a, b] = [from, to].map((body) => body.getBoundingClientRect()), middle = (r) => r.left + r.width / 2 - box.left;
    const isMirrored = middle(b) < middle(a);
    this.x = isMirrored ? box.width - middle(a) : middle(a);
    this.gap = Math.abs(middle(b) - middle(a));
    this.y = b.top + b.height / 2 - box.top;
    this.h = b.height;
    this.from = { dx: 0, y: (a.top + a.height / 2 - b.top - b.height / 2) / b.height, h: a.height / b.height };
    this.wait = wait;
    this.node = el('div', 'attack');
    this.node.setAttribute('aria-hidden', 'true');
    if (isMirrored) this.node.style.transform = 'scaleX(-1)';
    stage.append(this.node);
  }

  /**
   * Moves a node through frames. In a frame, t is the time in milliseconds, x goes from 0
   * at the attacker to 1 at the target, and dx, y and the width are in figure heights, from
   * the middle of the figures. What a frame leaves out stays as it was.
   */
  piece(node, width, frames, { grip = [50, 50], flip = false } = {}) {
    Object.assign(node.style, { width: `${width * this.h}px`, translate: `${-grip[0]}% ${-grip[1]}%`, transformOrigin: `${grip[0]}% ${grip[1]}%` });
    this.node.append(node);
    const start = frames[0].t, duration = frames.at(-1).t - start;
    let now = { x: 0, dx: 0, y: 0, turn: 0, size: 1, wide: 1, tall: 1, o: 1 };
    node.animate(frames.map((f) => {
      now = { ...now, ...f };
      const x = this.x + now.x * this.gap + now.dx * this.h, y = this.y + now.y * this.h;
      return {
        offset: (f.t - start) / duration, easing: f.ease ?? 'linear', opacity: now.o,
        transform: `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px) scale(${now.wide}, ${now.tall}) rotate(${now.turn}deg) scale(${now.size * (flip ? -1 : 1)}, ${now.size})`,
      };
    }), { delay: start + this.wait, duration, fill: 'both' });
    return node;
  }
  image(src, ...how) {
    const img = el('img');
    Object.assign(img, { src, alt: '', draggable: false });
    return this.piece(img, ...how);
  }
  /** The ability's own picture, larger for the rarest. */
  card(width, ...how) {
    return this.image(this.picture, width * (GRAND[this.rarity?.id] ?? 1), ...how);
  }
  draw(name, ...how) {
    return this.image(drawing(name), ...how);
  }
  /** Cleans up once everything has been shown. */
  end() {
    Promise.allSettled(this.node.getAnimations({ subtree: true }).map((a) => a.finished)).then(() => this.node.remove());
  }

  /** Something bursts on the target. */
  burst(name, width, t, more = {}) {
    this.draw(name, width * (this.critical ? 1.45 : 1), [
      { t: t - 30, x: 1, size: 0.3, turn: -25, o: 0, ease: 'ease-out', ...more },
      { t: t + 40, size: 1, turn: 0, o: 1 }, { t: t + 160, size: 1.06 }, { t: t + 340, size: 1.25, o: 0 },
    ]);
  }
  dust(t, width = 0.34) {
    for (const way of [-1, 1]) this.draw('dust', width, [
      { t, x: 1, dx: way * 0.1, y: 0.42, size: 0.4, o: 0, ease: 'ease-out' },
      { t: t + 70, dx: way * 0.24, size: 0.9, o: 1, ease: 'ease-out' }, { t: t + 460, dx: way * 0.46, y: 0.33, size: 1.3, o: 0 },
    ], { flip: way < 0 });
  }
  glow(t, color) {
    const node = el('div', 'attack__glow');
    node.style.setProperty('--glow', color);
    this.piece(node, 1.5, [{ t: t - 20, x: 1, size: 0.3, o: 0, ease: 'ease-out' }, { t: t + 50, size: 1, o: 0.7, ease: 'ease-out' }, { t: t + 420, size: 1.3, o: 0 }]);
  }
  /** The ability's picture comes out of the attacker and floats in front of it until t. */
  hover(width, t, more = [], how) {
    this.card(width, [{ t: 0, dx: 0.12, y: 0.05, size: 0.3, o: 0, ease: 'ease-out' }, { t: 150, ...HAND, size: 1, o: 1 }, ...more, { t }, { t: t + 200, y: HAND.y - 0.08, o: 0 }], how);
  }
}
const HAND = { dx: 0.36, y: -0.3 };
const GRAND = { epic: 1.1, legendary: 1.22 };

/** The path of something thrown between two times: up is how high it flies, and hand where it starts. */
const thrown = (from, to, up, { turn = 0, spin = 0, y = 0, small = 0.5, hand = { dx: 0.2, y: -0.18 } } = {}) => [0, 0.17, 0.34, 0.5, 0.67, 0.84, 1].map((p) => ({
  t: from + (to - from) * p, x: p, dx: hand.dx * (1 - p), y: hand.y * (1 - p) + y * p - up * 4 * p * (1 - p), turn: turn + spin * p, size: small + (1 - small) * p, o: p ? 1 : 0,
}));
const gone = (t) => ({ t: t + 50, size: 1.2, o: 0 });

/** Jaws that open around the target and snap shut, as wide as this, in figure heights. */
function jaws(s, hit, width) {
  const gap = width / 0.8;
  for (const way of [-1, 1]) s.draw('jaw', width, [
    { t: hit * 0.5, x: 1, y: way * 0.4 * gap, tall: -way, size: 0.7, o: 0, ease: 'ease-out' },
    { t: hit * 0.74, y: way * 0.47 * gap, size: 1, o: 1, ease: 'cubic-bezier(.7,0,1,.7)' },
    { t: hit, y: way * 0.17 * gap }, { t: hit + 120 }, { t: hit + 330, y: way * 0.42 * gap, o: 0 },
  ]);
}
function feathers(s, hit) {
  for (const [i, dx] of some([-0.2, 0.16, 0]).entries()) s.draw('feather', 0.3, [
    { t: hit + i * 40, x: 1, dx: dx / 3, y: -0.1, turn: i * 70, size: 0.6, o: 0, ease: 'ease-out' },
    { t: hit + 130 + i * 40, dx, y: -0.24, turn: i * 70 + 50, size: 1, o: 1 }, { t: hit + 390 + i * 40, dx: dx * 1.5 + 0.06, y: 0.1, turn: i * 70 - 20 }, { t: hit + 620 + i * 40, dx: dx * 1.5 - 0.05, y: 0.34, turn: i * 70 + 60, o: 0 },
  ]);
}

// One function for each way in data/attacks.js. hit is when the attack lands.
const SHOW = {
  punch: (s, { hit }) => s.burst('star', 0.52, hit),

  // Down in front of the attacker. The blade leaves its path in the air.
  slash(s, { hit, aim, grip, size = 0.74 }) {
    s.card(size, [
      { t: 0, x: 0.2, y: 0.1, turn: -95 - aim, size: 0.5, o: 0, ease: 'ease-out' },
      { t: hit * 0.5, x: 0.28, y: 0, turn: -150 - aim, size: 1, o: 1, ease: 'ease-in' },
      { t: hit, x: 1, dx: -0.44, y: 0.1, turn: 5 - aim, ease: 'ease-out' },
      { t: hit + 120, turn: 55 - aim }, { t: hit + 300, turn: 65 - aim, o: 0 },
    ], { grip });
    s.draw('slash', 0.92, [
      { t: hit - 50, x: 1, dx: -0.04, size: 0.7, turn: -35, o: 0, ease: 'ease-out' },
      { t: hit + 40, turn: 0, size: 1, o: 1 }, { t: hit + 150 }, { t: hit + 340, dx: 0.06, turn: 10, size: 1.1, o: 0 },
    ]);
  },

  // Straight at the target, tip first.
  stab(s, { hit, aim, twist, size = 0.7 }) {
    const held = hit + (twist ? 260 : 130);
    s.card(size, [
      { t: 0, x: 0.2, y: -0.05, turn: -aim, size: 0.5, o: 0, ease: 'ease-out' },
      { t: hit * 0.6, x: 0.08, size: 1, o: 1, ease: 'cubic-bezier(.7,0,1,.8)' },
      { t: hit, x: 1, dx: -0.24 }, ...(twist ? [{ t: hit + 60 }, { t: hit + 200, tall: -1 }] : []),
      { t: held }, { t: held + 190, dx: -0.5, o: 0 },
    ]);
    s.burst('star', 0.44, hit, { dx: 0.08, y: -0.05 });
  },

  // From high above the head.
  smash(s, { hit, aim, grip, size = 0.8 }) {
    s.card(size, [
      { t: 0, x: 0.2, y: -0.15, turn: -80 - aim, size: 0.5, o: 0, ease: 'ease-out' },
      { t: hit * 0.62, x: 0.55, y: -0.62, turn: -160 - aim, size: 1.05, o: 1, ease: 'ease-in' },
      { t: hit, x: 1, dx: -0.5, y: -0.24, turn: 12 - aim },
      { t: hit + 90, turn: 4 - aim }, { t: hit + 170, turn: 9 - aim }, { t: hit + 360, o: 0 },
    ], { grip });
    s.burst('star', 0.6, hit, { y: -0.26 });
    s.dust(hit);
  },

  // A long chain, swung round from behind. It is as long as the way to the target.
  lash(s, { hit, aim, grip }) {
    const size = Math.min(1.7, Math.max(1.1, (s.gap / s.h - 0.3) / 0.76));
    s.card(size, [
      { t: 0, x: 0.05, y: -0.2, turn: -100 - aim, size: 0.4, o: 0, ease: 'ease-out' },
      { t: hit * 0.55, y: -0.3, turn: -165 - aim, size: 0.75, o: 1, ease: 'ease-in' },
      { t: hit, x: 1, dx: -0.76 * size, y: -0.12, turn: -aim, size: 1, ease: 'ease-out' },
      { t: hit + 130, turn: 14 - aim }, { t: hit + 340, x: 0.6, turn: 40 - aim, size: 0.7, o: 0 },
    ], { grip });
    s.burst('star', 0.5, hit);
  },

  throw(s, { hit, burst, spin = 560, size = 0.46 }) {
    s.card(size, [...thrown(hit * 0.22, hit, 0.42, { spin }), gone(hit)]);
    if (burst !== 'bolt') return s.burst(burst, burst === 'dust' || burst === 'star' ? 0.6 : 0.82, hit, { turn: -12 });
    for (const [i, dx] of some([0.02, -0.24, 0.2]).entries()) {
      const t = hit - 20 + i * 90;
      s.draw('bolt', 0.8, [{ t, x: 1, dx, y: -0.4, size: 1.1, o: 0 }, { t: t + 25, y: -0.22, size: 1, o: 1 }, { t: t + 80, o: 0.5 }, { t: t + 110, o: 1 }, { t: t + 260, o: 0 }]);
    }
  },

  // Several small ones, one after the other.
  volley(s, { hit, aim = 0, flutter, size = 0.48 }) {
    for (const [i, y] of some([-0.16, 0.14, 0]).entries()) {
      const path = thrown(hit * 0.2 + i * 80, hit + i * 80, 0.12, { turn: -aim, y });
      if (flutter) path.forEach((f, n) => Object.assign(f, { y: f.y + (n % 2 ? -0.09 : 0.09) * (i % 2 ? -1 : 1), turn: n % 2 ? 14 : -14 }));
      s.card(size, [...path, gone(hit + i * 80)]);
      s.burst('star', 0.3, hit + i * 80, { dx: 0.06 - i * 0.08, y });
    }
  },

  // The creature jumps at the target, and its jaws snap shut.
  bite(s, { hit, flip, size = 0.66 }) {
    s.card(size, [
      { t: 0, dx: 0.15, y: 0.05, size: 0.4, o: 0, ease: 'ease-out' },
      { t: hit * 0.45, dx: 0.3, y: -0.12, turn: -14, size: 0.9, o: 1, ease: 'ease-in' },
      { t: hit * 0.92, x: 1, dx: -0.42, y: 0.02, turn: 6, size: 1.1 },
      { t: hit + 130 }, { t: hit + 320, dx: -0.6, turn: 0, o: 0 },
    ], { flip });
    jaws(s, hit, 0.8);
  },

  // Up, down on the target and away.
  swoop(s, { hit, flip, size = 0.78 }) {
    s.card(size, [
      { t: 0, dx: 0.1, y: -0.1, turn: -30, size: 0.4, o: 0 }, { t: hit * 0.2, dx: 0.12, y: -0.55, turn: -34, size: 0.7, o: 1 },
      { t: hit * 0.42, x: 0.3, y: -0.86, turn: -12, size: 0.95 }, { t: hit * 0.62, x: 0.62, y: -0.8, turn: 18, size: 1 }, { t: hit * 0.82, x: 0.88, y: -0.45, turn: 42 },
      { t: hit, x: 1, dx: 0, y: -0.04, turn: 26, size: 1.08 }, { t: hit + 110, dx: 0.24, y: -0.12, turn: -12 }, { t: hit + 330, dx: 0.8, y: -0.9, turn: -32, size: 0.8, o: 0 },
    ], { flip });
    s.burst('star', 0.46, hit);
    feathers(s, hit);
  },

  // The light flares up and spits fire.
  flame(s, { hit, fire = 'flame', shots = 1, size = 0.56 }) {
    s.hover(size, hit + (shots - 1) * 90, [{ t: hit * 0.42, turn: -9 }, { t: hit * 0.55, turn: 7, size: 1.12 }, { t: hit * 0.7, turn: 0, size: 1 }]);
    for (const i of some([...Array(shots).keys()])) {
      const from = hit * 0.45 + i * 90, to = hit + i * 90;
      s.draw(fire, 0.4, [
        { t: from, ...HAND, turn: -90, size: 0.3, o: 0, ease: 'ease-in' }, { t: from + 50, o: 1, size: 0.6, ease: 'ease-in' },
        { t: to, x: 1, dx: 0, y: (i - (shots - 1) / 2) * 0.24, size: 1.1 }, { t: to + 50, size: 1.5, o: 0 },
      ]);
      s.burst('star', 0.46, to, { y: (i - (shots - 1) / 2) * 0.24 });
    }
  },

  // An eye opens and its look burns.
  gaze(s, { hit, size = 0.56 }) {
    const across = s.gap / s.h - HAND.dx, slope = Math.atan2(-HAND.y, across) * 180 / Math.PI;
    s.card(size, [{ t: 0, dx: 0.2, y: -0.2, size: 0.7, tall: 0.05, o: 0, ease: 'ease-out' }, { t: hit * 0.4, ...HAND, size: 1, tall: 0.12, o: 1, ease: 'ease-out' }, { t: hit * 0.68, tall: 1.08 }, { t: hit + 200, tall: 1 }, { t: hit + 380, tall: 0.05, o: 0 }]);
    s.draw('beam', Math.hypot(across, HAND.y) + 0.25, [
      { t: hit * 0.7, ...HAND, turn: slope, size: 0.1, o: 0, ease: 'ease-in' },
      { t: hit, size: 1, o: 1 }, { t: hit + 60, o: 0.6 }, { t: hit + 110, o: 1 }, { t: hit + 180, o: 0.7 }, { t: hit + 340, o: 0 },
    ], { grip: [2, 50] });
  },

  // Rings of sound. What has a pitch swings like a bell, anything else puffs itself up.
  ring(s, { hit, pitch, size = 0.62 }) {
    const swing = pitch ? [-24, 24, -20, 16].map((turn, i) => ({ t: hit * (0.36 + i * 0.22), turn, ease: 'ease-in-out' }))
      : [1.22, 0.92, 1.2, 1].map((wide, i) => ({ t: hit * (0.36 + i * 0.2), wide, tall: wide > 1 ? 1.12 : 0.95, ease: 'ease-in-out' }));
    s.card(size, [{ t: 0, dx: 0.12, y: -0.2, size: 0.3, o: 0, ease: 'ease-out' }, { t: hit * 0.3, dx: HAND.dx, y: pitch ? -0.6 : HAND.y, size: 1, o: 1, ease: 'ease-in-out' }, ...swing, { t: hit + 220, turn: 0 }, { t: hit + 400, o: 0 }], { grip: pitch ? [50, 6] : [50, 50] });
    for (const i of some([0, 1, 2])) s.draw('ring', 0.95, [
      { t: hit * 0.42 + i * 95, ...HAND, size: 0.15, o: 0 }, { t: hit * 0.55 + i * 95, x: 0.2, size: 0.32, o: 1 },
      { t: hit + i * 95, x: 1, dx: 0, y: 0, size: 0.95 }, { t: hit + 190 + i * 95, x: 1.08, size: 1.2, o: 0 },
    ]);
  },

  // A sign turns around the target, and the thing itself comes down in it.
  spell(s, { hit, twist = 0, size = 0.54 }) {
    s.draw('sigil', 1.06, [
      { t: 0, x: 1, size: 0.2, o: 0, ease: 'ease-out' }, { t: hit * 0.5, size: 0.92, turn: 60, o: 0.9 }, { t: hit, size: 1, turn: 105, o: 1, ease: 'ease-out' },
      { t: hit + 120, size: 1.16, turn: 135 }, { t: hit + 380, size: 1.3, turn: 165, o: 0 },
    ]);
    s.card(size, [
      { t: 0, dx: 0.12, y: 0, size: 0.3, o: 0, ease: 'ease-out' }, { t: hit * 0.34, dx: 0.3, y: -0.5, size: 1, o: 1, ease: 'ease-in-out' },
      { t: hit * 0.74, x: 1, dx: 0, y: -0.72, turn: twist, ease: 'cubic-bezier(.7,0,1,.8)' }, { t: hit, y: -0.05, size: 1.1 }, { t: hit + 110, size: 1.2 }, { t: hit + 300, size: 1.45, o: 0 },
    ]);
  },

  // Spreads in the air and pulls tight.
  snare(s, { hit, size = 1.12 }) {
    s.card(size, [
      { t: 0, dx: 0.2, y: -0.15, turn: -70, size: 0.1, o: 0 }, { t: hit * 0.35, x: 0.15, size: 0.24, turn: -50, o: 1, ease: 'ease-in' },
      { t: hit, x: 1, dx: 0, y: 0, turn: 0, size: 1.06, ease: 'ease-out' }, { t: hit + 110, size: 0.8, ease: 'ease-in-out' }, { t: hit + 220, size: 0.92, ease: 'ease-in-out' }, { t: hit + 330, size: 0.78 }, { t: hit + 540, size: 0.74, o: 0 },
    ]);
  },

  // Breaks out of the ground under the target.
  rise(s, { hit, grip, size = 0.96 }) {
    s.dust(hit * 0.45);
    s.card(size, [
      { t: hit * 0.4, x: 1, y: 0.5, wide: 1.1, tall: 0.05, o: 0 }, { t: hit * 0.5, tall: 0.12, o: 1, ease: 'ease-in' },
      { t: hit, wide: 0.9, tall: 1.14, ease: 'ease-out' }, { t: hit + 110, wide: 1, tall: 1 }, { t: hit + 260, ease: 'ease-in' }, { t: hit + 440, tall: 0.1, o: 0 },
    ], { grip });
    for (const [i, dx] of some([-0.42, 0.4, -0.2, 0.24]).entries()) s.draw('clod', 0.16, [
      { t: hit * 0.6 + i * 25, x: 1, dx: dx / 4, y: 0.4, size: 0.5, o: 0, ease: 'ease-out' }, { t: hit * 0.72 + i * 25, dx: dx * 0.5, y: 0.05, size: 1, o: 1, turn: 90, ease: 'ease-out' },
      { t: hit + 60 + i * 25, dx: dx * 0.8, y: -0.16 - i * 0.05, turn: 180, ease: 'ease-in' }, { t: hit + 380 + i * 25, dx: dx * 1.1, y: 0.46, turn: 330 }, { t: hit + 460 + i * 25, o: 0 },
    ]);
  },

  // Falls out of the sky.
  drop(s, { hit, size = 0.86 }) {
    s.burst('star', 0.9, hit, { y: 0.2 });
    s.card(size, [
      { t: hit * 0.3, x: 1, dx: -0.12, y: -2.4, turn: -9, o: 0 }, { t: hit * 0.36, o: 1, ease: 'cubic-bezier(.6,0,1,.75)' },
      { t: hit, dx: 0, y: -0.02, turn: 0 }, { t: hit + 70, y: 0.05 }, { t: hit + 280 }, { t: hit + 480, y: 0.12, o: 0 },
    ]);
    s.dust(hit, 0.5);
  },
};

// What the strike of a companion shows, see data/companions.js. A pounce is the creature
// itself, so only its mark is drawn here.
const STRIKES = {
  pounce(s, { hit, mark }) {
    if (mark === 'jaw') return jaws(s, hit, 0.42);
    if (mark !== 'feather') return s.burst(mark, 0.54, hit, { dx: 0.02 });
    s.burst('star', 0.44, hit);
    feathers(s, hit);
  },
  spit(s, { hit, up, piece, mark }) {
    const turn = piece === 'flame' ? -90 : 0;
    s.draw(piece, 0.3, [...thrown(hit * 0.45, hit, up, { turn, spin: turn ? 0 : 200, hand: s.mouth }), gone(hit)]);
    s.burst(mark, 0.54, hit);
  },
  breath(s, { hit, piece, mark }) {
    for (const i of some([0, 1, 2, 3, 4, 5])) {
      const from = hit * 0.42 + i * 48, to = hit + i * 48, y = [0, -0.14, 0.13, -0.05, 0.08, 0][i];
      s.draw(piece, 0.42, [
        { t: from, ...s.mouth, turn: -90, size: 0.25, o: 0, ease: 'ease-in' }, { t: from + 40, size: 0.5, o: 1, ease: 'ease-in' },
        { t: to, x: 1, dx: 0, y, size: 1.15 }, { t: to + 90, size: 1.7, o: 0 },
      ]);
    }
    s.burst(mark, 0.6, hit);
  },
};

const SHARDS = { left: 'polygon(0 0,54% 0,43% 24%,57% 44%,44% 64%,55% 82%,49% 100%,0 100%)', right: 'polygon(100% 0,54% 0,43% 24%,57% 44%,44% 64%,55% 82%,49% 100%,100% 100%)' };
// What an effect looks like on its holder, from the moment it works.
const MARKS = {
  poison(s) {
    for (const [i, dx] of some([-0.2, 0.17, -0.02, 0.27]).entries()) s.draw('bubble', [0.22, 0.17, 0.27, 0.12][i], [
      { t: i * 70, dx, y: 0.28, size: 0.3, o: 0, ease: 'ease-out' }, { t: 130 + i * 70, y: 0.12, size: 1, o: 1 }, { t: 330 + i * 70, dx: dx + 0.05, y: -0.12 }, { t: 540 + i * 70, dx, y: -0.36 }, { t: 610 + i * 70, size: 1.4, o: 0 },
    ]);
  },
  burn(s, { fire = 'flame' } = {}) {
    for (const [i, dx] of some([-0.18, 0.18, 0]).entries()) s.draw(fire, [0.32, 0.36, 0.44][i], [
      { t: i * 60, dx, y: 0.34, size: 0.3, o: 0, ease: 'ease-out' }, { t: 130 + i * 60, tall: 1.2, size: 1, o: 1 }, { t: 230 + i * 60, tall: 0.9, dx: dx + 0.02 }, { t: 340 + i * 60, tall: 1.22, dx: dx - 0.02 }, { t: 450 + i * 60, tall: 0.95, dx }, { t: 680 + i * 60, tall: 1.4, wide: 0.5, o: 0 },
    ], { grip: [50, 96] });
  },
  bleed(s) {
    s.draw('claws', 0.66, [{ t: 0, dx: 0.12, y: -0.2, size: 1.2, o: 0, ease: 'ease-out' }, { t: 90, dx: 0, y: -0.04, size: 1, o: 1 }, { t: 340 }, { t: 620, y: 0, o: 0 }]);
    for (const [i, dx] of some([-0.17, 0.04, 0.2]).entries()) s.draw('drop', 0.15, [
      { t: 90 + i * 80, dx, y: 0.02, size: 0.4, o: 0 }, { t: 170 + i * 80, y: 0.08, size: 1, o: 1, ease: 'ease-in' }, { t: 520 + i * 80, y: 0.46 }, { t: 600 + i * 80, tall: 0.3, wide: 1.6, o: 0 },
    ]);
  },
  // Dropped at the feet.
  slow: (s) => s.draw('shackle', 0.44, [
    { t: 0, dx: 0.12, y: -0.3, turn: -20, o: 0, ease: 'ease-in' }, { t: 60, o: 1, ease: 'ease-in' }, { t: 230, y: 0.33, turn: 0, ease: 'ease-out' }, { t: 330, y: 0.22, turn: 8, ease: 'ease-in' }, { t: 430, y: 0.33, turn: 0 }, { t: 780 }, { t: 980, o: 0 },
  ]),
  weaken: (s) => s.draw('swirl', 0.42, [{ t: 0, y: -0.36, size: 0.3, o: 0, ease: 'ease-out' }, { t: 170, y: -0.52, size: 1, turn: 120, o: 1 }, { t: 760, turn: 480 }, { t: 960, turn: 580, size: 0.7, o: 0 }]),
  // The shield splits in two.
  sunder(s) {
    for (const [side, way] of [['left', -1], ['right', 1]]) s.draw('shield', 0.56, [
      { t: 0, size: 0.7, o: 0, ease: 'ease-out' }, { t: 110, size: 1.05, o: 1 }, { t: 230, size: 1 }, { t: 290, dx: way * 0.04, turn: way * 3, ease: 'ease-out' }, { t: 480, dx: way * 0.15, y: -0.02, turn: way * 14, ease: 'ease-in' }, { t: 760, dx: way * 0.25, y: 0.34, turn: way * 48, o: 0 },
    ]).style.clipPath = SHARDS[side];
  },
  guard: (s) => s.draw('shield', 0.62, [{ t: 0, y: 0.12, size: 0.4, o: 0, ease: 'ease-out' }, { t: 180, y: 0, size: 1.12, o: 1 }, { t: 290, size: 1 }, { t: 640 }, { t: 900, size: 1.12, o: 0 }]),
  heal(s) {
    for (const [i, dx] of some([-0.17, 0.18, 0.02]).entries()) s.draw('heart', [0.22, 0.18, 0.27][i], [
      { t: i * 80, dx, y: 0.16, size: 0.3, o: 0, ease: 'ease-out' }, { t: 160 + i * 80, y: 0, size: 1.1, o: 1 }, { t: 460 + i * 80, dx: dx * 1.2, y: -0.28, size: 1 }, { t: 640 + i * 80, y: -0.42, size: 0.8, o: 0 },
    ]);
  },
};
MARKS.mend = MARKS.heal;

/** Shows an attack between two figures. It lands after look.hit milliseconds. */
export function attack(stage, from, to, move, look, critical) {
  const scene = new Scene(stage, from, to), { key } = move;
  scene.critical = critical;
  if (key) Object.assign(scene, { picture: pictureOf(move), rarity: rarityOf(cardOf(key)) });
  if (GRAND[scene.rarity?.id]) scene.glow(look.hit, scene.rarity.color);
  SHOW[look.way](scene, look);
  scene.end();
}

/** Shows what comes out of a companion, and what it does to the target after strike.hit milliseconds. */
export function join(stage, pet, to, { mouth = [50, 50], ...strike }, color) {
  const scene = new Scene(stage, pet, to), { y, h } = scene.from;
  // It looks at its target, whichever side it stands on.
  scene.mouth = { dx: ((50 - mouth[0]) / 100) * h, y: y + ((mouth[1] - 50) / 100) * h };
  if (color) scene.glow(strike.hit, color);
  STRIKES[strike.way](scene, strike);
  scene.end();
}

/** Shows what an effect does to its holder, after wait milliseconds. */
export function mark(stage, body, type, look, wait) {
  const scene = new Scene(stage, body, body, wait);
  MARKS[type](scene, look);
  scene.end();
}

/** Health that one figure takes from the other, on its way for ms milliseconds. */
export function drain(stage, from, to, ms) {
  const scene = new Scene(stage, from, to);
  for (const [i, y] of some([-0.1, 0.12, 0]).entries()) scene.draw('heart', [0.2, 0.16, 0.24][i], [...thrown(i * 50, ms - 60 + i * 30, 0.2 + i * 0.08, { y }), gone(ms - 60 + i * 30)]);
  scene.end();
}
