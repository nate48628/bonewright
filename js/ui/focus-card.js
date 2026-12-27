// The one large card on screen, with its movement and embers.
import { createCard, el, rarityOf } from './card.js';
import { CardMotion } from './motion.js';
import { Embers } from './particles.js';
import { quality } from './quality.js';

export class FocusCard {
  constructor({ onTap } = {}) {
    this.holder = el('div', 'holder');
    const canvas = el('canvas', 'embers');
    canvas.hidden = true;
    this.node = el('div', 'stage', this.holder, canvas);
    this.embers = new Embers(canvas);
    this.motion = new CardMotion(this.node, this.embers);
    new ResizeObserver(() => {
      this.motion.measure();
      if (this.embers.on) this.embers.resize();
    }).observe(this.node);
    quality.onChange(() => this.updateEmbers());
    if (onTap) {
      let down = null;
      this.node.addEventListener('pointerdown', (e) => (down = [e.clientX, e.clientY]));
      this.node.addEventListener('pointerup', (e) => {
        // Turning the card by dragging is not a tap.
        if (down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 10) onTap();
        down = null;
      });
    }
  }

  show(card, look, { calm = false } = {}) {
    this.card = card;
    const node = createCard(card, 'full', look);
    this.holder.replaceChildren(node);
    this.node.style.setProperty('--rarity', rarityOf(card).color);
    this.motion.setCard(node, card, calm);
    this.updateEmbers();
    return node;
  }

  /** Something other than a card face, such as a card back. */
  showOther(node) {
    this.clear();
    this.holder.replaceChildren(node);
  }

  clear() {
    this.card = null;
    this.motion.setCard(null);
    this.holder.replaceChildren();
    this.updateEmbers();
  }

  updateEmbers() {
    const r = this.card?.rarity;
    this.embers.setActive(quality.extras && ['epic', 'legendary', 'mythic'].includes(r), r);
  }
}
