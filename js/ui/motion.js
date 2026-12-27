// Drives the one focused card: drag, mouse, phone tilt and idle sway.
// Only transforms change here, so the browser never has to repaint the card.
import { tilt } from '../tilt.js';
import { settings } from '../settings.js';
import { rarityOf } from './card.js';

const clamp = (v) => Math.max(-1, Math.min(1, v));

export class CardMotion {
  constructor(stage, embers) {
    this.stage = stage;
    this.embers = embers;
    this.pos = { x: 0, y: 0 };
    this.pointer = null;
    this.body = null;
    this.last = 0;
    stage.addEventListener('pointerdown', (e) => {
      stage.setPointerCapture(e.pointerId);
      this.track(e);
    });
    stage.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'mouse' || this.pointer) this.track(e);
    });
    const release = () => (this.pointer = null);
    for (const type of ['pointerup', 'pointercancel', 'pointerleave']) stage.addEventListener(type, release);
    requestAnimationFrame((t) => this.frame(t));
  }

  track(e) {
    if (!this.box) return;
    this.pointer = {
      x: clamp(((e.clientX - this.box.left) / this.box.width) * 2 - 1),
      y: clamp(((e.clientY - this.box.top) / this.box.height) * 2 - 1),
    };
  }

  setCard(node, card) {
    this.body = node?.querySelector('.card__body') ?? null;
    if (!node) return;
    this.rarity = rarityOf(card);
    this.layers = [...node.querySelectorAll('[data-depth]')].map((n) => ({ n, d: Number(n.dataset.depth) }));
    this.measure();
    // Rare and above arrive slightly turned, so the foil sweeps once as they settle.
    const sweep = this.rarity.tilt > 7 && !settings.lowEffects;
    this.pos = { x: sweep ? -1 : 0, y: sweep ? -0.5 : 0 };
    this.shown = null;
  }

  measure() {
    this.box = this.body?.parentElement.getBoundingClientRect();
  }

  target(time) {
    if (this.pointer) return this.pointer;
    if (tilt.active) return tilt;
    const sways = this.rarity.id === 'epic' || this.rarity.id === 'legendary';
    if (sways && !settings.lowEffects) return { x: Math.sin(time * 0.7) * 0.32, y: Math.cos(time * 0.53) * 0.2 };
    return { x: 0, y: 0 };
  }

  frame(ms) {
    requestAnimationFrame((t) => this.frame(t));
    const dt = Math.min(0.05, (ms - this.last) / 1000);
    this.last = ms;
    if (!this.body) return;
    const time = ms / 1000;
    const max = this.rarity.tilt;
    if (max) {
      const goal = this.target(time);
      const ease = 1 - Math.exp(-dt * (this.pointer ? 14 : 5));
      this.pos.x += (goal.x - this.pos.x) * ease;
      this.pos.y += (goal.y - this.pos.y) * ease;
      this.apply(max);
    }
    this.embers.draw(time, dt, this.pos.x);
  }

  apply(max) {
    const { x, y } = this.pos;
    const key = `${x.toFixed(3)},${y.toFixed(3)}`;
    if (key === this.shown) return;
    this.shown = key;
    this.body.style.transform = `perspective(1000px) rotateX(${(-y * max).toFixed(2)}deg) rotateY(${(x * max).toFixed(2)}deg)`;
    for (const { n, d } of this.layers) n.style.transform = `translate3d(${(x * d).toFixed(2)}%, ${(y * d).toFixed(2)}%, 0)`;
  }
}
