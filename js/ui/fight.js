// The battle: opponent on top, you in the middle, your abilities at the bottom.
// Each turn is saved before it is shown, so closing the game never replays one.
import { effectShort, passiveShort } from '../../data/effects.js';
import { RACES } from '../../data/races.js';
import { act, chooseMove, damageOf, fighters, foeById, leaveBattle, startBattle } from '../core/battle.js';
import { foeLoadout } from '../core/fighter.js';
import { beatenWith, foeBuild, rewardOf } from '../core/levels.js';
import { cardOf } from '../core/copies.js';
import { matchup } from '../core/game.js';
import { LOSS_SHARDS } from '../../data/balance.js';
import { buzz, hush, play, playMusic } from '../audio.js';
import { settings } from '../settings.js';
import { game } from '../store.js';
import { bodyOf, flinch, strike, walkIn } from './body.js';
import { artUrl, el, emblem, rarityOf } from './card.js';
import { celebrate } from './celebrate.js';
import { button } from './dom.js';
import { confirmFirst } from './panels.js';
import { showPortrait } from './portrait.js';
import { quality } from './quality.js';
import { aRace, matchupLine } from './race.js';
import { prizeText } from './prize.js';
import { winsText } from './progress.js';

const HEALS = ['heal', 'mend'];
const OVER_TIME = { poison: 'Poison', burn: 'Burn', bleed: 'Bleeding' };

export class Fight {
  /** onDone(tab) is told which tab to show next. */
  constructor({ onDone }) {
    this.onDone = onDone;
    this.active = false;
  }

  start(foeId) {
    if (game.commit((s) => startBattle(s, foeId))) this.open();
  }

  /** Shows the saved battle, new or half finished. */
  open() {
    const { battle } = game.state;
    this.active = true;
    this.busy = false;
    this.foe = foeById(battle.foe);
    this.all = fighters(game.state);
    this.reopened = Boolean(battle.result);
    // A win that was already counted on this level, so the result can say so.
    this.again = !battle.result && beatenWith(game.state, battle.foe).includes(game.state.race);
    this.bars = { you: this.bar('Your health'), foe: this.bar(`${this.foe.name}, health`) };
    this.round = el('span', 'fight__round');
    this.quit = button('Give up', () => confirmFirst('Give up?', `You get nothing, and ${this.foe.name}’s race will be drawn again.`, 'Give up', () => this.leave('battle')), 'chip');
    this.log = el('div', 'fight__log', matchupLine(this.all.you.race, battle.race));
    this.log.setAttribute('aria-live', 'polite');
    this.bodies = { foe: bodyOf(foeLoadout(this.foe, battle.race, foeBuild(this.foe, battle.rival).cards), `${this.foe.name}’s`), you: bodyOf(game.state.loadout, 'Your', game.state.passive) };
    for (const side of ['foe', 'you']) this.bodies[side].classList.add(`body--${side}`);
    this.stage = el('div', 'fight__stage', showPortrait(this.foe.appearance), el('div', 'fight__shade'),
      el('header', 'topbar', el('div', '', el('h1', '', this.foe.name), this.foeRace = el('p', 'fight__race', emblem(battle.race), `Level ${battle.level} ${RACES[battle.race].name}`, this.round)), this.quit),
      el('div', 'fight__side fight__side--foe', this.bars.foe.node), this.bodies.foe, this.bodies.you);
    this.you = el('div', 'fight__side fight__side--you', el('p', 'fight__race', emblem(this.all.you.race), `You, ${RACES[this.all.you.race].name}`), this.bars.you.node);
    this.bottom = el('div', 'fight__bottom');
    this.hurt = el('div', 'fight__hurt');
    this.node = el('dialog', 'full fight', this.stage, this.log, this.you, this.bottom, this.hurt);
    this.node.setAttribute('aria-label', `Battle with ${this.foe.name}`);
    this.node.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (game.state.battle?.result) this.leave('battle');
      else this.quit.click();
    });
    this.node.addEventListener('close', () => this.active && this.node.showModal());
    this.node.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !(Number(e.key) >= 1)) return;
      this.bottom.querySelectorAll('.move')[e.key - 1]?.click();
    });
    document.querySelector('.app').append(this.node);
    this.node.showModal();
    playMusic('fight');
    if (!battle.result) {
      play('fight');
      if (!quality.still) {
        walkIn(this.bodies.foe, -1);
        walkIn(this.bodies.you, 1);
      }
    }
    this.render();
    const isNew = !battle.result && battle.round === 1 && !battle.second;
    // The race was unknown until now, so it is shown off for a moment.
    if (isNew && !quality.still) this.foeRace.animate([{ transform: 'scale(1.5)', opacity: 0 }, { transform: 'scale(1.5)', opacity: 1, offset: 0.35 }, { transform: 'none', opacity: 1 }], { duration: 900, easing: 'ease-out' });
    if (battle.result || battle.turn === 'you') return this.next();
    // An opponent that goes first waits until both have walked in and the race is read.
    this.waiting = setTimeout(() => this.next(), isNew ? 1500 : quality.still ? 0 : 700);
  }

  bar(label) {
    const fill = el('div', 'bar__fill'), text = el('span', 'bar__text'), effects = el('p', 'fight__effects');
    const track = el('div', 'bar', fill, text);
    track.setAttribute('role', 'meter');
    track.setAttribute('aria-label', label);
    return { fill, text, effects, track, node: el('div', '', track, effects) };
  }

  setHealth(side, hp) {
    const { fill, text, track } = this.bars[side], max = this.all[side].maxHp;
    this.hp[side] = hp;
    fill.style.transform = `scaleX(${hp / max})`;
    fill.classList.toggle('is-low', hp / max <= 0.25);
    text.textContent = `${hp} / ${max}`;
    track.setAttribute('aria-valuemax', max);
    track.setAttribute('aria-valuenow', hp);
  }

  render() {
    const { battle } = game.state;
    this.hp = {};
    this.round.textContent = `Round ${battle.round}`;
    for (const side of ['you', 'foe']) {
      this.setHealth(side, battle.hp[side]);
      const { passive } = this.all[side];
      this.bars[side].effects.replaceChildren(...(passive ? [el('span', 'is-passive', `${passiveShort(passive)}, always`)] : []), ...battle.effects[side].map((e) => el('span', ['guard'].includes(e.type) ? 'is-good' : 'is-bad', `${effectShort([e.type, e.amount])}, ${e.turns} ${e.turns === 1 ? 'turn' : 'turns'}`)));
    }
    const yours = battle.turn === 'you' && !battle.result && !this.busy;
    if (!battle.result) this.bottom.replaceChildren(el('div', 'moves', ...this.all.you.moves.map((m, i) => this.move(m, i, yours))));
  }

  move(move, index, yours) {
    const { battle } = game.state;
    const wait = battle.wait.you[index], damage = damageOf(battle, this.all, 'you', move), ends = damage >= battle.hp.foe;
    const effect = move.effect ? effectShort(move.effect) : '';
    const b = button([el('span', 'move__name', move.name),
      wait ? el('span', 'move__wait', `Ready in ${wait}`) : el('span', 'move__damage', el('strong', '', String(damage)), ends ? ' wins' : ' damage'),
      el('span', 'move__effect', effect)], () => this.use(index), 'move');
    if (move.key) {
      const card = cardOf(move.key), img = el('img');
      img.src = artUrl(card.art.subject, true);
      img.alt = '';
      img.draggable = false;
      b.prepend(img);
      b.style.setProperty('--rarity', rarityOf(card).color);
    }
    b.classList.toggle('is-ending', ends && !wait);
    b.disabled = !yours || wait > 0;
    return b;
  }

  use(index) {
    if (this.busy || game.state.battle?.turn !== 'you') return;
    this.turn(index);
  }

  /** Lets the opponent act if it is up, and shows the result once there is one. */
  next() {
    const { battle } = game.state;
    if (battle.result) this.showResult();
    else if (battle.turn === 'foe') this.turn(chooseMove(battle, this.all));
    else this.render();
  }

  async turn(index) {
    this.busy = true;
    const { node } = this; // another fight may have started by the time this turn has been shown
    const { battle } = game.state, side = battle.turn, move = this.all[side].moves[index];
    this.bottom.querySelectorAll('.move').forEach((b, i) => {
      b.disabled = true;
      if (side === 'you' && i === index) b.classList.add('is-used');
    });
    const events = game.commit((s) => act(s, index));
    if (events) await this.show(side, move, events);
    if (!this.active || this.node !== node) return;
    this.busy = false;
    this.render();
    if (events) this.next();
    // Not saved, so not played: the phone's storage is full.
    else if (side === 'foe') this.bottom.replaceChildren(el('div', 'actions', button('Try again', () => this.next(), 'button button--main')));
  }

  async show(side, move, events) {
    const { node } = this;
    const quick = settings.skipAnimations || quality.still;
    const wait = (ms) => new Promise((done) => setTimeout(done, quick ? ms * 0.55 : ms));
    const who = side === 'you' ? 'You use' : `${this.foe.name} uses`;
    const effect = events.some((e) => e.type === 'effect') ? `. ${effectShort(move.effect)}` : '';
    const { critical } = events[0];
    this.say(`${who} ${move.name}: ${events[0].amount} damage${effect}`);
    for (const e of events) {
      if (!this.active || this.node !== node) return;
      if (e.type === 'effect') continue;
      if (e.type === 'hit') {
        if (!quality.still) strike(this.bodies[side], move.slot, side === 'you' ? -1 : 1);
        if (move.key && !quick) {
          this.cast(move, side);
          await wait(330);
        } else await wait(120);
        if (!this.active || this.node !== node) return;
        play(side === 'you' ? 'strike' : 'hurt');
        if (critical) {
          play('critical');
          this.say(`Critical hit! ${move.name}: ${e.amount} damage${effect}`);
        }
        // Healing has its own sound, once the health comes back.
        if (move.effect && move.effect[0] !== 'heal' && events.some((x) => x.type === 'effect')) play(move.effect[0]);
        if (critical) buzz([70, 30, 110]);
        else if (side === 'foe') buzz(35);
        if (!quality.still) this.shake(side === 'you' ? this.stage.querySelector('.portrait') : this.node, critical ? 2.2 : 1);
        if (side === 'foe') this.flash();
        if (!quality.still) flinch(this.bodies[e.to], side === 'you' ? -1 : 1);
      } else {
        await wait(380);
        if (!this.active || this.node !== node) return;
        if (e.type === 'mend') this.say(`${cardOf(game.state.passive).name}: you heal ${e.amount} health`);
        if (OVER_TIME[e.type]) this.say(`${OVER_TIME[e.type]}: ${e.to === 'you' ? 'you lose' : `${this.foe.name} loses`} ${e.amount} health`);
        play(HEALS.includes(e.type) ? 'heal' : 'tick');
      }
      this.setHealth(e.to, this.hp[e.to] + (HEALS.includes(e.type) ? e.amount : -e.amount));
      this.number(this.bodies[e.to], e);
    }
    await wait((side === 'you' ? 620 : 520) + (critical ? 450 : 0));
  }

  say(text) {
    this.log.replaceChildren(el('p', '', text));
  }

  number(target, { type, amount, critical }) {
    const n = el('span', `pop ${HEALS.includes(type) ? 'is-good' : ''}${critical ? 'is-critical' : ''}`, `${HEALS.includes(type) ? '+' : '−'}${amount}`, critical ? el('span', 'pop__critical', 'Critical!') : null);
    target.append(n);
    setTimeout(() => n.remove(), critical ? 1350 : 900);
  }

  /** The ability's picture lunges at its target. */
  cast(move, side) {
    const img = el('img', `cast cast--${side}`);
    img.src = artUrl(cardOf(move.key).art.subject);
    img.alt = '';
    this.stage.append(img);
    setTimeout(() => img.remove(), 620);
  }

  shake(node, size = 1) {
    node.animate([0, -9, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x * size}px)` })), 260 * size ** 0.6);
  }

  flash() {
    this.hurt.animate([{ opacity: 0.75 }, { opacity: 0 }], 380);
  }

  showResult() {
    const { battle } = game.state, won = battle.result === 'won';
    this.quit.hidden = true;
    this.stage.classList.toggle('is-down', won);
    this.bodies.you.classList.add(won ? 'is-winner' : 'is-beaten');
    this.bodies.foe.classList.add(won ? 'is-beaten' : 'is-winner');
    const { celebration } = game.state.wearing;
    if (won && celebration) {
      this.bodies.you.classList.add('is-celebrating');
      celebrate(this.bodies.you, celebration);
    }
    hush(3);
    play('fell');
    // Beating the last opponent with the last race raised the level at once.
    const { level } = game.state, raised = won && level > battle.level;
    setTimeout(() => play(raised ? 'levelUp' : won ? 'win' : 'lose'), 320);
    if (raised && !this.reopened) buzz([80, 60, 80, 60, 240]);
    this.say(won ? `${this.foe.name} is beaten` : 'You were beaten');
    const mine = this.all.you.race, theirs = this.all.foe.race;
    const weak = !won && matchup(mine, theirs) < 1;
    this.bottom.replaceChildren(
      el('div', `fight__result ${raised ? 'is-raised' : ''}`, el('h2', '', raised ? `Level ${level}!` : won ? 'You win' : 'You lose'), el('p', '', won ? prizeText(rewardOf(this.foe, battle.level)) : `${LOSS_SHARDS} shards`),
        ...(raised ? [el('p', 'fight__hint', 'You beat everyone with every race. Opponents are now matched to your strength, and pay more.')] : []),
        ...(won && !raised ? [el('p', 'fight__hint', this.again ? `You had already beaten ${this.foe.name} as ${aRace(mine)} on this level.` : `Level ${level}: ${winsText(game.state)}`)] : []),
        ...(weak ? [el('p', 'fight__hint', `${RACES[mine].name} is weak against ${RACES[theirs].name}, but ${this.foe.name}’s race changes every fight.`)] : [])),
      el('div', 'actions', button('Opponents', () => this.leave('battle')), button(won ? 'Open packs' : 'Change cards', () => this.leave(won ? 'packs' : 'character'), 'button button--main')),
    );
  }

  leave(tab) {
    if (!game.commit((s) => leaveBattle(s))) return;
    clearTimeout(this.waiting);
    this.active = false;
    this.node.close();
    this.node.remove();
    this.onDone(tab);
  }
}
