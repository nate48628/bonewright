// Opening a pack, or several together: tear, flip each card from lowest to highest,
// summary. A god pack shows itself before its cards.
// The cards are rolled and saved in one step before the first animation, and
// the place in the pack is saved at every flip.
import { CARDS } from '../../data/cards.js';
import { RACES } from '../../data/races.js';
import { MAX_LEVEL } from '../../data/balance.js';
import { GOD_PACK, PACK_TYPES } from '../../data/odds.js';
import { cardOf, raceOf } from '../core/copies.js';
import { canBuy, costOf, equip, isMatched, RECORDED } from '../core/game.js';
import { GOD_PACK_ONE_IN, godPacks } from '../core/packs.js';
import { firstFinds, openPacks, setPrize } from '../core/sets.js';
import { buzz, hush, play, playMusic } from '../audio.js';
import { RARITIES } from '../../data/theme.js';
import { settings, setSetting } from '../settings.js';
import { shareLegend } from '../share.js';
import { game } from '../store.js';
import { comparison } from './compare.js';
import { createCard, el, lookOf, rarityIcon, rarityOf } from './card.js';
import { button, holdBack, toast } from './dom.js';
import { FocusCard } from './focus-card.js';
import { paintRays } from './foil.js';
import { createPack, lightPack } from './pack.js';
import { createPile } from './pile.js';
import { packText, shardText } from './prize.js';
import { bar, nextGoal } from './progress.js';
import { quality } from './quality.js';
import { setPrizeText } from './sets.js';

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
const GOD_COLOR = RARITIES.find((r) => r.id === 'legendary').color;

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
    this.ahead = button('Skip ahead', () => this.skipAhead());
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
    this.jump = null;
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
    this.pile?.settle();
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
    // While many cards turn by themselves, one button stays where it is: a new one
    // for each card would make quick taps miss.
    if (this.auto && game.state.reveal.packs > 1) {
      if (this.actions.lastChild === this.ahead) return;
      [left, middle, right] = [null, null, this.ahead];
    }
    this.actions.classList.add('actions--places');
    this.actions.replaceChildren(...[left, middle, right].map((b) => b ?? el('span')));
  }
  row(...buttons) {
    this.actions.classList.remove('actions--places');
    this.actions.replaceChildren(...buttons);
  }

  // ---------- 1. tear ----------
  startTear(type, many = 1) {
    this.open();
    this.phase = 'tear';
    this.type = type;
    this.many = many;
    this.pile = many > 1 ? createPile(type, many) : null;
    this.count.textContent = many > 1 ? `${(many * PACK_TYPES[type].size).toLocaleString()} cards` : PACK_TYPES[type].name;
    const packs = this.pile?.packs ?? [createPack(type)];
    const [pack] = packs, tops = packs.map((p) => p.querySelector('.pack__top'));
    const area = el('div', 'tear', el('div', 'tear__glow'), this.pile?.node ?? pack);
    this.body.replaceChildren(area);
    const light = lightPack(pack);
    this.info.replaceChildren(el('p', 'info__status', `Swipe across the top to tear ${many > 1 ? 'them all' : 'it'} open.`));
    this.row(button('Back', () => this.close()), button(many > 1 ? 'Tear all open' : 'Tear open', () => this.finishTear(packs, 1), 'button button--main'));
    if (settings.skipAnimations || settings.lowEffects) this.pile?.settle();
    else this.pile?.start();
    let from = null, progress = 0, side = 1;
    const place = () => {
      for (const top of tops) {
        top.style.transformOrigin = side > 0 ? '100% 100%' : '0% 100%';
        top.style.transform = `translateY(${-progress * 14}px) rotate(${side * progress * 13}deg)`;
      }
    };
    area.addEventListener('pointerdown', (e) => {
      if (this.phase !== 'tear') return;
      this.pile?.settle();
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
      if (progress === 1) this.finishTear(packs, side);
    });
    const release = () => {
      light(null);
      from = null;
      if (this.phase !== 'tear') return;
      if (progress > 0.55) this.finishTear(packs, side);
      else {
        progress = 0;
        place();
      }
    };
    area.addEventListener('pointerup', release);
    area.addEventListener('pointercancel', release);
  }

  async finishTear(packs, side) {
    if (this.phase !== 'tear') return;
    this.phase = 'busy';
    this.pile?.settle();
    // Rolled, added to the collection and saved here, before anything is shown.
    const options = { count: this.many, ...(game.testMode && game.testRoll ? { roll: game.testRoll } : {}) };
    if (!game.commit((s) => openPacks(s, this.type, options))) {
      this.close();
      return;
    }
    this.hurried = false;
    play(settings.skipAnimations ? 'tearQuick' : this.pile ? 'tearAll' : 'tear');
    buzz(settings.skipAnimations ? 40 : [30, 40, 40, 30, 90]);
    this.info.replaceChildren();
    this.row();
    const ms = settings.skipAnimations ? 120 : 420;
    // A god pack only loses its strip: the rest is still needed.
    const stays = !this.pile && godPacks(game.state.reveal).length > 0;
    const all = packs.flatMap((pack, i) => {
      const top = pack.querySelector('.pack__top'), rest = pack.querySelector('.pack__rest');
      // In a pile each follows the one in front of it, and flies its own way.
      const delay = settings.skipAnimations ? 0 : i * 45, far = side * (160 - i * 34);
      return [
        // The strip peels away with the sound, then comes off.
        this.animate(top, [{ transform: top.style.transform || 'none', opacity: 1 }, { transform: `translateY(-26px) rotate(${side * 24}deg)`, opacity: 1, offset: 0.6 }, { transform: `translate(${far}px, -260px) rotate(${side * (70 + i * 40)}deg)`, opacity: 0 }], { duration: ms, delay, fill: 'forwards' }),
        ...(stays ? [] : [this.animate(rest, [{ transform: 'none', opacity: 1 }, { transform: 'translateY(30%) scale(.9)', opacity: 0 }], { duration: ms * 0.4, delay: delay + ms * 0.6, fill: 'forwards' })]),
      ];
    });
    if (this.pile) {
      const end = settings.skipAnimations ? ms : ms + (packs.length - 1) * 45;
      all.push(this.animate(this.pile.total, [{ transform: 'none', opacity: 1 }, { transform: 'none', opacity: 1, offset: 0.4 }, { transform: 'translateY(-60%) scale(1.8)', opacity: 0 }], { duration: end, easing: 'ease-in', fill: 'forwards' }));
    }
    await Promise.all(all);
    this.pile = null;
    this.resume(packs);
  }

  /** Shows the cards that are saved but not seen yet. packs are the ones just torn open, if any were. */
  resume(packs = []) {
    this.open();
    const { reveal } = game.state;
    this.gods = godPacks(reveal);
    if (this.gods.length && !reveal.next) this.showGodPack(packs);
    else this.showNext();
  }

  // ---------- 2. a god pack ----------
  async showGodPack(packs) {
    const { lowEffects, skipAnimations } = settings, { reveal } = game.state, gods = this.gods.length, many = reveal.packs > 1;
    this.phase = 'busy';
    this.hurried = skipAnimations || !packs.length;
    const dark = el('div', 'fx fx--dark'), rays = el('canvas', 'fx-rays'), flash = el('div', 'fx fx--flash');
    const words = el('div', 'god__words', el('h1', '', gods > 1 ? `${gods} god packs` : 'God pack'), el('p', '', `${GOD_PACK_ONE_IN} packs`));
    const pack = many ? null : packs[0], layer = el('div', 'god', dark, rays, ...(pack ? [pack] : []), flash);
    // Its cards, face down, in an arch over the words.
    const count = PACK_TYPES[reveal.type].size, cards = Array.from({ length: count }, (_, i) => {
      const node = el('div', 'god__card');
      node.style.setProperty('--turn', `${(i / (count - 1) - 0.5) * 148}deg`);
      return node;
    });
    layer.style.setProperty('--rarity', GOD_COLOR);
    layer.addEventListener('click', () => this.tap());
    this.body.replaceChildren(layer);
    this.count.textContent = '';
    this.info.replaceChildren(el('p', 'info__status', ''));
    this.row(button('Skip', () => this.hurry()));

    // Everything goes dark, and light breaks out of the pack.
    const ms = lowEffects ? 700 : 2300;
    if (!this.hurried) {
      hush(ms / 1000 + 7);
      play('godRise');
      buzz([20, 140, 25, 120, 30, 100, 40, 80, 50, 60, 60, 40, 80, 30, 100]);
    }
    this.animate(dark, [{ opacity: 0 }, { opacity: 0.97 }], { duration: ms * 0.3 });
    if (!lowEffects) {
      paintRays(rays, GOD_COLOR);
      this.animate(rays, [{ opacity: 0, transform: 'scale(.2) rotate(0deg)' }, { opacity: 1, transform: 'scale(1.15) rotate(60deg)' }], { duration: ms });
      if (pack) this.shake(ms, 11, pack);
    }
    await this.wait(ms);

    play('god');
    buzz([200, 60, 200, 60, 200, 60, 500]);
    this.hurried = skipAnimations;
    if (pack) this.animate(pack, [{ transform: 'none', opacity: 1 }, { transform: 'scale(1.8)', opacity: 0 }], { duration: 260, fill: 'forwards' });
    if (!lowEffects) this.animate(flash, [{ opacity: 1 }, { opacity: 0 }], { duration: 1500 });
    flash.before(...cards, words);
    for (const [i, card] of cards.entries()) this.animate(card, [{ transform: 'rotate(0deg) translateY(0) scale(.3)', opacity: 0 }, {}], { duration: 520, delay: 90 + i * 34, easing: 'cubic-bezier(.2,1.4,.4,1)' });
    this.animate(words, [{ transform: 'scale(2.8)', opacity: 0 }, { transform: 'scale(.93)', opacity: 1, offset: 0.7 }, { transform: 'none', opacity: 1 }], { duration: 560 });
    if (quality.extras && !skipAnimations) rays.animate([{ transform: 'scale(1.15) rotate(60deg)' }, { transform: 'scale(1.15) rotate(420deg)' }], { duration: 48_000, iterations: Infinity });
    const which = !many ? 'Every card' : gods > 1 ? `${gods} of these ${reveal.packs} packs. Every card in them` : `One of these ${reveal.packs} packs. Every card in it`;
    this.info.replaceChildren(el('p', 'info__status info__god', `${which} is Epic or better, and at least ${GOD_PACK.legendaries} are Legendary.`));
    const next = button('See the cards', () => this.tap(), 'button button--main');
    this.row(next);
    holdBack(next);
    // Somebody who was tapping quickly still gets to see it.
    this.phase = 'rest';
    setTimeout(() => {
      if (this.phase === 'rest') this.phase = 'god';
    }, 700);
  }

  // ---------- 3. cards ----------

  /** How long things take under Flip all: shorter with many cards, 1 for one pack. */
  get pace() {
    return Math.min(1, 10 / game.state.reveal.cards.length);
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
    this.count.replaceChildren(`Card ${this.index + 1} of ${reveal.cards.length}`, ...(this.gods.includes(this.result.pack) ? [el('span', 'reveal__god', 'God pack')] : []));
    const back = el('div', `back back--${rarity.id}`, el('div', 'back__glow'), el('div', 'back__face'));
    this.focus.showOther(back);
    this.focus.node.style.setProperty('--rarity', rarity.color);
    if (isBig(rarity.id)) this.auto = false;
    // Under Flip all the last result stays until the next, or the text would flicker.
    if (!this.auto) this.info.replaceChildren(el('p', 'info__status', rarity.id === 'mythic' ? 'Something is awake. Tap to reveal.' : isBig(rarity.id) ? 'Something stirs. Tap to reveal.' : 'Tap the card to flip it.'));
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

    const half = this.hurried ? 60 : (this.auto ? 80 + 80 * this.pace : pace.flip) / 2;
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
      await this.wait(110 + 220 * this.pace);
      if (!this.auto || this.phase !== 'face') return;
      const to = this.jump;
      this.jump = null;
      if (to !== null) game.commit((s) => void (s.reveal.next = to));
      this.showNext();
    }
  }

  /** From Flip all with many packs, straight to the first Epic or better, or the end. */
  skipAhead() {
    const { cards, next } = game.state.reveal;
    const big = cards.findIndex((c, i) => i >= next && isBig(cardOf(c.id).rarity));
    this.jump = big < 0 ? cards.length : big;
    this.hurry();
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

  shake(ms, size, node = this.focus.holder) {
    const steps = Math.round(ms / 45);
    const frames = Array.from({ length: steps }, (_, i) => {
      const s = (i / steps) ** 2 * size;
      return { transform: `translate(${((i % 2) * 2 - 1) * s}px, ${Math.sin(i * 1.7) * s * 0.6}px) scale(${1 + (i / steps) * 0.07})` };
    });
    this.animate(node, frames, { duration: ms, easing: 'linear', fill: 'none' });
  }

  outcome(result, first) {
    if (!result.isNew && !result.raised) return `+${shardText(result.shards)}`;
    return first ? 'New card' : result.isNew ? 'New copy' : `Level ${result.level}`;
  }

  showResult() {
    const { result, card } = this;
    const { id } = result;
    const { reveal } = game.state, firsts = firstFinds(game.state), first = firsts[this.index];
    const found = reveal.found + firsts.slice(0, this.index + 1).filter(Boolean).length;
    const status = first ? `New ${card.kind === 'companion' ? 'companion' : 'card'}! ${found} of ${CARDS.length} found`
      : result.isNew ? `New ${RACES[raceOf(id)].name} copy${isMatched(game.state, id) ? ', matches your race' : ''}`
      : `Duplicate: ${result.raised ? `now level ${result.level}` : `already level ${MAX_LEVEL}`}, sold for ${shardText(result.shards)}`;
    if (result.shards) play('shards');
    const pull = RECORDED.includes(card.rarity) ? game.state.legends.find((l) => l.id === id && l.pack === result.pack) : null;
    const { equipped, node } = comparison(game.state, id);
    this.info.replaceChildren(el('p', `info__status ${first ? 'is-first' : result.isNew ? 'is-new' : ''}`, status), node);
    const last = this.index + 1 === reveal.cards.length;
    this.place(
      pull ? button('Share', () => shareLegend(pull).catch(() => toast('The picture could not be made.'))) : null,
      equipped ? Object.assign(button('Equipped', () => {}), { disabled: true }) : button('Equip now', () => {
        if (!game.commit((s) => equip(s, id))) return;
        this.auto = false;
        play('equip');
        this.showResult();
      }),
      button(last ? `See all ${reveal.cards.length}` : 'Next card', () => this.tap(), 'button button--main'),
    );
  }

  tap() {
    if (this.phase === 'back') this.flip();
    else if (this.phase === 'busy') this.hurry();
    else if (this.phase === 'face' || this.phase === 'god') this.showNext();
  }

  // ---------- 4. summary ----------
  showSummary() {
    this.phase = 'summary';
    this.focus.clear();
    const { reveal } = game.state, firsts = firstFinds(game.state);
    this.count.textContent = reveal.packs > 1 ? `Packs ${reveal.pack} to ${reveal.pack + reveal.packs - 1}` : `Pack ${reveal.pack}`;
    const best = reveal.cards.map((r, i) => [r, firsts[i]]).reverse();
    const grid = el('div', 'summary'), gods = this.gods.length, many = reveal.packs > 1;
    if (gods) grid.append(el('div', 'summary__god', el('h1', '', gods > 1 ? `${gods} god packs` : 'God pack'), ...(many ? [el('p', '', `${gods > 1 ? 'Their' : 'Its'} cards have a golden frame.`)] : [])));
    // Many packs can mean hundreds of cards: each is only built as it comes near.
    const near = new IntersectionObserver((entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue;
        near.unobserve(target);
        const { result: r } = target;
        target.append(createCard(cardOf(r.id), 'thumb', lookOf(game.state, r.id, r.level)));
      }
    }, { root: grid, rootMargin: '300px 0px' });
    for (const [r, first] of best) {
      const place = el('div', 'summary__card');
      place.result = r;
      grid.append(el('div', `summary__cell ${many && this.gods.includes(r.pack) ? 'is-god' : ''}`, place, el('span', first ? 'is-first' : r.isNew ? 'is-new' : '', this.outcome(r, first))));
      near.observe(place);
    }
    this.body.replaceChildren(grid);
    const fresh = reveal.cards.filter((c) => c.isNew).length;
    const shards = reveal.cards.reduce((a, c) => a + c.shards, 0);
    const ups = reveal.cards.filter((c) => c.raised).length;
    this.info.replaceChildren(el('p', 'info__status', [fresh && `${fresh.toLocaleString()} new`, ups && `${ups.toLocaleString()} upgraded`, shards && `+${shardText(shards)}`].filter(Boolean).join(', ')));
    if (reveal.packs > 1) {
      this.info.append(el('p', 'tally', ...RARITIES.map((r) => [r, reveal.cards.filter((c) => cardOf(c.id).rarity === r.id).length]).filter(([, n]) => n).reverse().map(([r, n]) => {
        const node = el('span', '', rarityIcon(r), n.toLocaleString());
        node.style.setProperty('--rarity', r.color);
        node.setAttribute('aria-label', `${n} ${r.name}`);
        return node;
      })));
    }
    this.showProgress(reveal, firsts.filter(Boolean).length);
    const finish = () => game.commit((s) => void (s.reveal = null));
    const show = (...buttons) => {
      this.row(...buttons);
      holdBack(...buttons);
    };
    const { type } = reveal, { packs } = game.state;
    const done = button('Done', () => finish() && this.close(), 'button');
    const more = (label, next, count = 1) => button(label, () => finish() && this.startTear(next, count), 'button button--main');
    // Another of the same if there is one, or as many as were just opened. If none can
    // be paid for, a pack of the other type that is waiting.
    const other = Object.keys(PACK_TYPES).find((t) => packs[t]), most = canBuy(game.state, type);
    if (packs[type] > 1) show(done, button('Open one', () => finish() && this.startTear(type)), more(`Open all ${packs[type].toLocaleString()}`, type, packs[type]));
    else if (packs[type]) show(done, more('Open another (1)', type));
    else if (most) {
      const count = most >= reveal.packs ? reveal.packs : 1, cost = costOf(game.state, type, count).toLocaleString();
      show(done, more(count > 1 ? `Buy ${count} more for ${cost} shards` : `Another for ${cost} shards`, type, count));
    } else if (other) show(done, more(`Open a ${PACK_TYPES[other].name}`, other));
    else {
      done.classList.add('button--main');
      show(done);
    }
  }

  /** What the cards did for the collection: sets they finished, and a level if it was waiting for them. */
  showProgress({ sets, level }, fresh) {
    const { found } = game.state;
    if (level) this.info.append(el('p', 'info__level', `Level ${level}!`));
    // Opening a lot at once can finish many sets.
    if (sets.length > 3) this.info.append(el('p', 'info__set', `${sets.length} sets finished: ${packText({ gilded: sets.reduce((sum, id) => sum + setPrize(id), 0) })}`));
    else this.info.append(...sets.map((id) => el('p', 'info__set', setPrizeText(id))));
    this.info.append(el('p', 'info__found', `${found.length} of ${CARDS.length} cards found${fresh ? `, ${fresh} of them just now` : ''}`), bar(found.length / CARDS.length),
      el('p', 'info__goal', level ? 'This level is done. Opponents are now matched to your strength.' : nextGoal(game.state)));
    if (level) play('levelUp');
    else if (sets.length) play('win');
    if (level || sets.length) buzz([80, 60, 80, 60, 240]);
  }

  key(e) {
    if (e.key !== ' ' && e.key !== 'Enter' && e.key !== 'ArrowRight') return false;
    if (document.activeElement?.closest?.('.reveal button') && e.key !== 'ArrowRight') return false;
    if (this.phase === 'tear') this.actions.lastChild.click();
    else this.tap();
    return true;
  }
}
