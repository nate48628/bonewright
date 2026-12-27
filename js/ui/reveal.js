// Opening a pack: tear, flip each card from lowest to highest, summary.
// The cards are rolled and saved in one step before the first animation, and
// the place in the pack is saved at every flip.
import { RACES } from '../../data/races.js';
import { MAX_LEVEL } from '../../data/balance.js';
import { PACK_TYPES } from '../../data/odds.js';
import { cardOf, raceOf } from '../core/copies.js';
import { equip, isMatched, openPack, payment, RECORDED } from '../core/game.js';
import { buzz, hush, play, playMusic } from '../audio.js';
import { settings, setSetting } from '../settings.js';
import { shareLegend } from '../share.js';
import { game } from '../store.js';
import { comparison } from './compare.js';
import { createCard, el, lookOf, rarityIcon, rarityOf } from './card.js';
import { button, toast } from './dom.js';
import { FocusCard } from './focus-card.js';
import { paintRays } from './foil.js';
import { createPack, lightPack } from './pack.js';
import { quality } from './quality.js';

// Milliseconds. build: suspense before the flip. rest: how long the finished
// card holds the screen before taps count again.
const PACE = {
  common: { build: 0, flip: 200, rest: 0 },
  uncommon: { build: 0, flip: 260, rest: 0 },
  rare: { build: 450, flip: 560, rest: 150 },
  epic: { build: 2100, flip: 700, rest: 900 },
  legendary: { build: 5200, flip: 1000, rest: 1800 },
  mythic: { build: 8200, flip: 1300, rest: 2400 },
};
const isBig = (rarity) => ['epic', 'legendary', 'mythic'].includes(rarity);

export class Reveal {
  constructor({ onDone }) {
    this.onDone = onDone;
    this.focus = new FocusCard({ onTap: () => this.tap() });
    this.dark = el('div', 'fx fx--dark');
    this.rays = el('canvas', 'fx-rays');
    this.flash = el('div', 'fx fx--flash');
    this.focus.node.prepend(this.dark, this.rays);
    this.focus.node.append(this.flash);
    this.count = el('p', 'reveal__count');
    this.skipButton = button('', () => {
      setSetting('skipAnimations', !settings.skipAnimations);
      this.hurry();
      this.renderTop();
    }, 'chip');
    this.soundButton = button('', () => {
      setSetting('sound', !settings.sound);
      playMusic();
      this.renderTop();
    }, 'chip');
    this.info = el('div', 'info');
    this.actions = el('div', 'actions');
    this.body = el('div', 'reveal__body');
    this.node = el('section', 'reveal', el('header', 'reveal__top', this.count, this.skipButton, this.soundButton), this.body, this.info, this.actions);
    this.node.setAttribute('aria-label', 'Opening a pack');
    this.running = new Set();
    this.phase = 'closed';
  }

  get active() {
    return this.phase !== 'closed';
  }

  open() {
    document.getElementById('shell').inert = true;
    if (!this.node.isConnected) document.querySelector('.app').append(this.node);
    this.auto = false;
    this.renderTop();
  }

  close() {
    this.phase = 'closed';
    this.focus.clear();
    this.node.remove();
    document.getElementById('shell').inert = false;
    this.onDone();
  }

  renderTop() {
    this.skipButton.textContent = settings.skipAnimations ? 'Animations off' : 'Animations on';
    this.skipButton.setAttribute('aria-pressed', !settings.skipAnimations);
    this.soundButton.textContent = settings.sound ? 'Sound on' : 'Sound off';
    this.soundButton.setAttribute('aria-pressed', settings.sound);
  }

  // ---------- timing helpers: a tap ends whatever is playing ----------
  hurry() {
    this.hurried = true;
    for (const stop of [...this.running]) stop();
  }
  wait(ms) {
    if (this.hurried || ms <= 0) return Promise.resolve();
    return new Promise((done) => {
      const stop = () => {
        clearTimeout(timer);
        this.running.delete(stop);
        done();
      };
      const timer = setTimeout(stop, ms);
      this.running.add(stop);
    });
  }
  animate(node, frames, options) {
    const a = node.animate(frames, { fill: 'both', easing: 'ease-out', ...options });
    const stop = () => {
      if (a.playState === 'running') a.effect.getTiming().iterations === Infinity ? a.cancel() : a.finish();
    };
    this.running.add(stop);
    if (this.hurried) stop();
    return a.finished.catch(() => {}).finally(() => this.running.delete(stop));
  }
  clearEffects() {
    for (const node of [this.dark, this.rays, this.flash, this.focus.holder]) for (const a of node.getAnimations()) a.cancel();
  }

  /**
   * Three fixed places: Flip all or Share on the left, Equip now in the middle,
   * and the next step on the right. Nothing else ever moves under a thumb that
   * is tapping quickly.
   */
  place(left, middle, right) {
    this.actions.classList.add('actions--places');
    this.actions.replaceChildren(...[left, middle, right].map((b) => b ?? el('span')));
  }
  row(...buttons) {
    this.actions.classList.remove('actions--places');
    this.actions.replaceChildren(...buttons);
  }

  // ---------- 1. tear ----------
  startTear(type) {
    this.open();
    this.phase = 'tear';
    this.type = type;
    this.count.textContent = PACK_TYPES[type].name;
    const pack = createPack(type);
    const top = pack.querySelector('.pack__top'), rest = pack.querySelector('.pack__rest');
    const area = el('div', 'tear', el('div', 'tear__glow'), pack);
    this.body.replaceChildren(area);
    const light = lightPack(pack);
    this.info.replaceChildren(el('p', 'info__status', 'Swipe across the top to tear it open.'));
    this.row(button('Back', () => this.close()), button('Tear open', () => this.finishTear(top, rest, 1), 'button button--main'));
    let from = null, progress = 0, side = 1;
    const place = () => {
      top.style.transformOrigin = side > 0 ? '100% 100%' : '0% 100%';
      top.style.transform = `translateY(${-progress * 14}px) rotate(${side * progress * 13}deg)`;
    };
    area.addEventListener('pointerdown', (e) => {
      if (this.phase !== 'tear') return;
      from = e.clientX;
      area.setPointerCapture(e.pointerId);
    });
    area.addEventListener('pointermove', (e) => {
      light((e.clientX - area.getBoundingClientRect().left) / area.clientWidth);
      if (from === null || this.phase !== 'tear') return;
      const moved = e.clientX - from;
      side = moved < 0 ? -1 : 1;
      progress = Math.min(1, Math.abs(moved) / (pack.clientWidth * 0.8));
      place();
      if (progress === 1) this.finishTear(top, rest, side);
    });
    const release = () => {
      light(null);
      from = null;
      if (this.phase !== 'tear') return;
      if (progress > 0.55) this.finishTear(top, rest, side);
      else {
        progress = 0;
        place();
      }
    };
    area.addEventListener('pointerup', release);
    area.addEventListener('pointercancel', release);
  }

  async finishTear(top, rest, side) {
    if (this.phase !== 'tear') return;
    this.phase = 'busy';
    // Rolled, added to the collection and saved here, before anything is shown.
    const options = game.testMode && game.testRoll ? { roll: game.testRoll } : {};
    if (!game.commit((s) => openPack(s, this.type, options))) {
      this.close();
      return;
    }
    this.hurried = false;
    play(settings.skipAnimations ? 'tearQuick' : 'tear');
    buzz(settings.skipAnimations ? 40 : [30, 40, 40, 30, 90]);
    this.info.replaceChildren();
    this.row();
    const ms = settings.skipAnimations ? 120 : 420;
    await Promise.all([
      // The strip peels away with the sound, then comes off.
      this.animate(top, [{ transform: top.style.transform || 'none', opacity: 1 }, { transform: `translateY(-26px) rotate(${side * 24}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${side * 160}px, -260px) rotate(${side * 70}deg)`, opacity: 0 }], { duration: ms, fill: 'forwards' }),
      this.animate(rest, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(30%) scale(.9)', opacity: 0 }], { duration: ms * 0.4, delay: ms * 0.6, fill: 'forwards' }),
    ]);
    this.resume();
  }

  // ---------- 2. cards ----------
  resume() {
    this.open();
    this.showNext();
  }

  showNext() {
    const { reveal } = game.state;
    this.hurried = false;
    this.clearEffects();
    if (reveal.next >= reveal.cards.length) return this.showSummary();
    this.index = reveal.next;
    this.result = reveal.cards[this.index];
    this.card = cardOf(this.result.id);
    const rarity = rarityOf(this.card);
    if (this.focus.node.parentElement !== this.body) this.body.replaceChildren(this.focus.node);
    this.count.textContent = `Card ${this.index + 1} of ${reveal.cards.length}`;
    const back = el('div', `back back--${rarity.id}`, el('div', 'back__glow'), el('div', 'back__face'));
    this.focus.showOther(back);
    this.focus.node.style.setProperty('--rarity', rarity.color);
    this.info.replaceChildren(el('p', 'info__status', rarity.id === 'mythic' ? 'Something is awake. Tap to reveal.' : isBig(rarity.id) ? 'Something stirs. Tap to reveal.' : 'Tap the card to flip it.'));
    if (isBig(rarity.id)) this.auto = false;
    this.place(
      button('Flip all', () => {
        this.auto = !isBig(rarity.id);
        this.flip();
      }),
      null,
      button(isBig(rarity.id) ? 'Reveal' : 'Flip', () => this.flip(), 'button button--main'),
    );
    this.phase = 'back';
    this.animate(this.focus.holder, [{ transform: 'translateY(26px) scale(.94)', opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: settings.skipAnimations || this.auto ? 90 : 190, fill: 'none' });
    if (this.auto) this.flip();
  }

  async flip() {
    if (this.phase !== 'back') return;
    this.phase = 'busy';
    // Marks this card as seen. It has been owned since the pack was torn.
    if (!game.commit((s) => void (s.reveal.next = this.index + 1))) {
      this.phase = 'back';
      return;
    }
    const { id } = rarityOf(this.card);
    const pace = PACE[id];
    const { holder } = this.focus;
    this.hurried = settings.skipAnimations;
    this.place(null, null, button('Skip', () => this.hurry()));
    if (isBig(id)) this.info.replaceChildren(el('p', 'info__status', ''));
    if (id === 'rare') await this.buildRare(pace.build);
    if (id === 'epic') await this.buildEpic(pace.build);
    if (id === 'legendary') await this.buildLegendary(pace.build);
    if (id === 'mythic') await this.buildMythic(pace.build);

    const half = this.hurried ? 60 : (this.auto ? 160 : pace.flip) / 2;
    await holder.animate([{ transform: 'perspective(900px) rotateY(0)' }, { transform: 'perspective(900px) rotateY(90deg)' }], { duration: half, easing: 'ease-in' }).finished;
    this.focus.show(this.card, lookOf(game.state, this.result.id, this.result.level), { calm: true });
    play(id);
    if (id === 'rare') buzz(30);
    if (id === 'epic') buzz([60, 40, 120]);
    if (id === 'legendary') buzz([120, 60, 120, 60, 400]);
    if (id === 'mythic') buzz([200, 80, 200, 80, 200, 80, 700]);
    if (isBig(id) && !settings.lowEffects) this.animate(this.flash, [{ opacity: id === 'epic' ? 0.75 : 1 }, { opacity: 0 }], { duration: { epic: 650, legendary: 1300, mythic: 2000 }[id] });
    await holder.animate([{ transform: `perspective(900px) rotateY(-90deg) scale(${isBig(id) ? 1.12 : 1})` }, { transform: 'perspective(900px) rotateY(0) scale(1)' }], { duration: half * (isBig(id) ? 1.6 : 1), easing: 'cubic-bezier(.2,.9,.3,1.1)' }).finished;
    this.showResult();
    await this.wait(this.auto ? 0 : pace.rest);
    this.phase = 'face';
    // The rays and darkness cost a lot to draw, so they leave once the card lands.
    if (isBig(id)) for (const node of [this.rays, this.dark]) this.animate(node, [{ opacity: getComputedStyle(node).opacity }, { opacity: 0 }], { duration: 900 });
    if (this.auto) {
      await this.wait(330);
      if (this.auto && this.phase === 'face') this.showNext();
    }
  }

  async buildRare(ms) {
    this.animate(this.focus.holder, [{ transform: 'scale(1)' }, { transform: 'scale(1.05)' }], { duration: ms, fill: 'none' });
    await this.wait(this.auto ? 120 : ms);
  }

  startRays(ms) {
    if (settings.lowEffects) return;
    paintRays(this.rays, rarityOf(this.card).color);
    this.animate(this.rays, [{ opacity: 0, transform: 'scale(.3) rotate(0deg)' }, { opacity: 1, transform: 'scale(1) rotate(50deg)' }], { duration: ms });
  }

  async buildEpic(ms) {
    if (settings.lowEffects) ms = 700;
    hush(ms / 1000 + 3);
    play('epicRise');
    this.animate(this.dark, [{ opacity: 0 }, { opacity: 0.85 }], { duration: ms * 0.4 });
    this.startRays(ms);
    if (!settings.lowEffects) this.shake(ms, 5);
    buzz([15, 200, 20, 160, 30, 120, 40, 80, 60]);
    await this.wait(ms);
  }

  async buildLegendary(ms) {
    if (settings.lowEffects) ms = 1200;
    hush(ms / 1000 + 6);
    const beat = ms * 0.17;
    this.animate(this.dark, [{ opacity: 0 }, { opacity: 0.97 }], { duration: beat });
    // Three heartbeats in the dark, then the light breaks through.
    for (let i = 0; i < 3 && !this.hurried; i++) {
      play('heartbeat');
      buzz([40, 160, 60]);
      const size = 1 + 0.035 * (i + 1);
      if (!settings.lowEffects) this.animate(this.focus.holder, [{ transform: 'scale(1)' }, { transform: `scale(${size})`, offset: 0.18 }, { transform: 'scale(1)', offset: 0.36 }, { transform: `scale(${size})`, offset: 0.5 }, { transform: 'scale(1)' }], { duration: beat * 0.9, fill: 'none' });
      await this.wait(beat);
    }
    if (this.hurried) return;
    play('legendaryRise');
    const rise = ms - beat * 3;
    this.startRays(rise);
    if (!settings.lowEffects) this.shake(rise, 9);
    await this.wait(rise);
  }

  async buildMythic(ms) {
    if (settings.lowEffects) ms = 1500;
    hush(ms / 1000 + 8);
    this.animate(this.dark, [{ opacity: 0 }, { opacity: 1 }], { duration: ms * 0.12 });
    play('toll');
    await this.wait(ms * 0.2);
    // The heart starts slowly and then races. Each beat lights the dark for a moment.
    for (let i = 0; i < 6 && !this.hurried; i++) {
      const beat = ms * (0.13 - i * 0.017);
      play('heartbeat');
      buzz([50, 130, 80]);
      if (!settings.lowEffects) {
        const size = 1.03 + 0.012 * i;
        this.animate(this.focus.holder, [{ transform: 'scale(1)' }, { transform: `scale(${size})`, offset: 0.18 }, { transform: 'scale(1)', offset: 0.4 }, { transform: `scale(${size})`, offset: 0.54 }, { transform: 'scale(1)' }], { duration: beat * 0.95, fill: 'none' });
        this.animate(this.flash, [{ opacity: 0 }, { opacity: 0.1 + 0.04 * i, offset: 0.15 }, { opacity: 0 }], { duration: beat * 0.9, fill: 'none' });
      }
      await this.wait(beat);
    }
    if (this.hurried) return;
    play('mythicRise');
    const rise = ms * 0.275;
    this.startRays(rise);
    if (!settings.lowEffects) this.shake(rise, 13);
    await this.wait(rise);
  }

  shake(ms, size) {
    const steps = Math.round(ms / 45);
    const frames = Array.from({ length: steps }, (_, i) => {
      const s = (i / steps) ** 2 * size;
      return { transform: `translate(${((i % 2) * 2 - 1) * s}px, ${Math.sin(i * 1.7) * s * 0.6}px) scale(${1 + (i / steps) * 0.07})` };
    });
    this.animate(this.focus.holder, frames, { duration: ms, easing: 'linear', fill: 'none' });
  }

  outcome(result) {
    if (!result.isNew && !result.raised) return `+${result.shards.toLocaleString()} shards`;
    return result.isNew ? 'New' : `Level ${result.level}`;
  }

  showResult() {
    const { result, card } = this;
    const { id } = result;
    const status = result.isNew ? `New ${RACES[raceOf(id)].name} card${isMatched(game.state, id) ? ', matches your race' : ''}` : `Duplicate: ${result.raised ? `now level ${result.level}` : `already level ${MAX_LEVEL}`}, sold for ${result.shards.toLocaleString()} shards`;
    if (result.shards) play('shards');
    const pull = RECORDED.includes(card.rarity) ? game.state.legends.find((l) => l.id === id && l.pack === game.state.reveal.pack) : null;
    const { equipped, node } = comparison(game.state, id);
    this.info.replaceChildren(el('p', `info__status ${result.isNew ? 'is-new' : ''}`, status), node);
    const last = this.index + 1 === game.state.reveal.cards.length;
    this.place(
      pull ? button('Share', () => shareLegend(pull).catch(() => toast('The picture could not be made.'))) : null,
      equipped ? Object.assign(button('Equipped', () => {}), { disabled: true }) : button('Equip now', () => {
        if (!game.commit((s) => equip(s, id))) return;
        this.auto = false;
        play('equip');
        this.showResult();
      }),
      button(last ? `See all ${game.state.reveal.cards.length}` : 'Next card', () => this.tap(), 'button button--main'),
    );
  }

  tap() {
    if (this.phase === 'back') this.flip();
    else if (this.phase === 'busy') this.hurry();
    else if (this.phase === 'face') this.showNext();
  }

  // ---------- 3. summary ----------
  showSummary() {
    this.phase = 'summary';
    this.focus.clear();
    const { reveal } = game.state;
    this.count.textContent = `Pack ${reveal.pack}`;
    const best = [...reveal.cards].reverse();
    const grid = el('div', 'summary', ...best.map((r) => {
      const card = cardOf(r.id);
      const cell = el('div', 'summary__cell', createCard(card, 'thumb', lookOf(game.state, r.id, r.level)), el('span', r.isNew ? 'is-new' : '', this.outcome(r)));
      return cell;
    }));
    this.body.replaceChildren(grid);
    const fresh = reveal.cards.filter((c) => c.isNew).length;
    const shards = reveal.cards.reduce((a, c) => a + c.shards, 0);
    const ups = reveal.cards.filter((c) => c.raised).length;
    this.info.replaceChildren(el('p', 'info__status', [fresh && `${fresh} new`, ups && `${ups} upgraded`, shards && `+${shards.toLocaleString()} shards`].filter(Boolean).join(', ')));
    const finish = () => game.commit((s) => void (s.reveal = null));
    // Another of the same if possible, or else a free one.
    const next = payment(game.state, reveal.type) ? reveal.type : 'standard';
    const paid = payment(game.state, next);
    this.row(
      button('Done', () => finish() && this.close()),
      button(next !== reveal.type ? 'Open a free pack' : paid === 'shards' ? `Another for ${PACK_TYPES[next].price} shards` : `Open another (${paid === 'free' ? 'free' : game.state.packs[next]})`, () => finish() && this.startTear(next), 'button button--main'),
    );
  }

  key(e) {
    if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'ArrowRight') return false;
    if (document.activeElement?.closest?.('.reveal button') && e.key !== 'ArrowRight') return false;
    if (this.phase === 'tear') this.actions.lastChild.click();
    else this.tap();
    return true;
  }
}
