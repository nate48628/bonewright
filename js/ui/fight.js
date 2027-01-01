// The battle: opponent on top, you in the middle, your abilities at the bottom.
// Each turn is stored before it is shown, so closing the game never replays one. The
// opponent is one of the game's own, or another player (js/online/match.js).
import { effectShort, passiveShort } from '../../data/effects.js';
import { RACES } from '../../data/races.js';
import { act, chooseMove, companionActs, companionWaits, damageOf, effectOf, fighters, foeById, leaveBattle, otherSide, startBattle } from '../core/battle.js';
import { foeCompanion, foeLoadout } from '../core/fighter.js';
import { foeBuild, shardsFor, WINS_PER_LEVEL, winsThisLevel } from '../core/levels.js';
import { cardOf } from '../core/copies.js';
import { canBuy, matchup, packCount } from '../core/game.js';
import { WINS_EACH } from '../../data/balance.js';
import { buzz, hush, play, playMusic } from '../audio.js';
import { settings } from '../settings.js';
import { game } from '../store.js';
import { attack, drain, join, lookOf, mark, prepare } from './attacks.js';
import { bodyOf, flinch, strike, walkIn } from './body.js';
import { artUrl, el, emblem, rarityOf } from './card.js';
import { celebrate } from './celebrate.js';
import { leap, strikeOf } from './companion.js';
import { button, holdBack } from './dom.js';
import { confirmFirst } from './panels.js';
import { showPortrait } from './portrait.js';
import { quality } from './quality.js';
import { aRace, matchupLine } from './race.js';
import { packText, shardText } from './prize.js';
import { nextGoal, pips, winsText } from './progress.js';

const HEALS = ['heal', 'mend'];
const OVER_TIME = { poison: 'Poison', burn: 'Burn', bleed: 'Bleeding' };

/** A fight against one of the game's own opponents. It is kept in the save. */
function soloMatch() {
  const { battle, loadout, companion, passive, wearing } = game.state, opponent = foeById(battle.foe), all = fighters(game.state);
  const { cards } = foeBuild(opponent, battle.rival);
  const play = async (index) => {
    const events = game.commit((s) => act(s, index));
    return events && { index, events };
  };
  return {
    solo: true,
    opponent,
    all,
    name: opponent.name,
    look: opponent.appearance,
    about: `Level ${battle.level}`,
    you: { loadout, companion, passive, cheer: wearing.celebration },
    foe: { loadout: foeLoadout(opponent, battle.race, cards), companion: foeCompanion(battle.race, cards), passive: null, cheer: null },
    get battle() {
      return game.state.battle;
    },
    play,
    theirs: () => play(chooseMove(game.state.battle, all)),
    leave: () => game.commit((s) => leaveBattle(s)),
  };
}

export class Fight {
  /** onDone(tab) is told which tab to show next. */
  constructor({ onDone }) {
    this.onDone = onDone;
    this.active = false;
  }

  start(foeId) {
    if (game.commit((s) => startBattle(s, foeId))) this.open();
  }

  /** Shows a fight, new or half finished: the saved battle, or a match with a player. */
  open(match = soloMatch()) {
    const { battle } = match;
    this.match = match;
    this.name = match.name;
    this.active = true;
    this.busy = false;
    this.over = false;
    this.again = null;
    this.all = match.all;
    this.reopened = Boolean(battle.result);
    this.bars = { you: this.bar('Your health'), foe: this.bar(`${this.name}, health`) };
    this.round = el('span', 'fight__round');
    this.quit = button('Give up', () => confirmFirst('Give up?', match.solo ? `It costs nothing, and ${this.name}’s race will be drawn again. But only a full battle pays: ${shardText(shardsFor(match.opponent, battle.level, false))}, even if you lose.` : `${this.name} wins this fight.`, 'Give up', () => (match.solo ? this.leave('battle') : match.giveUp())), 'chip');
    this.log = el('div', 'fight__log', matchupLine(this.all.you.race, this.all.foe.race));
    this.log.setAttribute('aria-live', 'polite');
    this.bodies = { foe: bodyOf(match.foe, `${this.name}’s`), you: bodyOf(match.you, 'Your') };
    this.pets = {};
    for (const side of ['foe', 'you']) {
      this.bodies[side].classList.add(`body--${side}`);
      const pet = this.bodies[side].querySelector('.pet');
      if (!pet) continue;
      pet.due = el('span', 'pet__due');
      pet.append(pet.due);
      this.pets[side] = pet;
    }
    this.scene = match.solo ? showPortrait(match.look) : el('div', 'fight__arena');
    this.net = el('p', 'fight__net', 'Connection lost. Trying again…');
    this.net.hidden = true;
    this.stage = el('div', 'fight__stage', this.scene, el('div', 'fight__shade'),
      el('header', 'topbar', el('div', '', el('h1', '', this.name), this.foeRace = el('p', 'fight__race', emblem(this.all.foe.race), `${match.about} ${RACES[this.all.foe.race].name}`, this.round)), this.quit),
      el('div', 'fight__side fight__side--foe', this.bars.foe.node), this.bodies.foe, this.bodies.you, this.net);
    this.you = el('div', 'fight__side fight__side--you', el('p', 'fight__race', emblem(this.all.you.race), `You, ${RACES[this.all.you.race].name}`), this.bars.you.node);
    this.bottom = el('div', 'fight__bottom');
    this.hurt = el('div', 'fight__hurt');
    this.node = el('dialog', `full fight ${match.solo ? '' : 'fight--versus'}`, this.stage, this.log, this.you, this.bottom, this.hurt);
    this.node.setAttribute('aria-label', `Battle with ${this.name}`);
    this.node.addEventListener('cancel', (e) => {
      e.preventDefault();
      if (this.over) this.leave(match.solo ? 'battle' : 'multiplayer');
      else this.quit.click();
    });
    this.node.addEventListener('close', () => this.active && this.node.showModal());
    this.node.addEventListener('keydown', (e) => {
      if (e.ctrlKey || e.metaKey || e.altKey || !(Number(e.key) >= 1)) return;
      this.bottom.querySelectorAll('.move')[e.key - 1]?.click();
    });
    document.querySelector('.app').append(this.node);
    this.node.showModal();
    if (!quality.still) prepare([...this.all.you.moves, ...this.all.foe.moves]);
    playMusic('fight');
    if (!battle.result) {
      play('fight');
      if (!quality.still) {
        walkIn(this.bodies.foe, -1);
        walkIn(this.bodies.you, 1);
        for (const { due } of Object.values(this.pets)) due.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 250, delay: 850, fill: 'backwards' });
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
    const { battle } = this.match;
    this.hp = {};
    this.round.textContent = `Round ${battle.round}`;
    for (const side of ['you', 'foe']) {
      this.setHealth(side, battle.hp[side]);
      const { passive } = this.all[side], pet = this.pets[side];
      if (pet) {
        // When the companion strikes next, in the same words as for an ability.
        const rounds = companionWaits(battle, this.all[side], side);
        pet.due.textContent = rounds ? `In ${rounds}` : 'Ready';
        pet.due.classList.toggle('is-ready', !rounds);
        pet.due.hidden = Boolean(battle.result);
      }
      this.bars[side].effects.replaceChildren(...(passive ? [el('span', 'is-passive', `${passiveShort(passive)}, always`)] : []), ...battle.effects[side].map((e) => el('span', ['guard'].includes(e.type) ? 'is-good' : 'is-bad', `${effectShort([e.type, e.amount])}, ${e.turns} ${e.turns === 1 ? 'turn' : 'turns'}`)));
    }
    const yours = battle.turn === 'you' && !battle.result && !this.busy;
    if (!battle.result) this.bottom.replaceChildren(el('div', `moves ${yours || this.match.solo ? '' : 'is-waiting'}`, ...this.all.you.moves.map((m, i) => this.move(m, i, yours))));
  }

  move(move, index, yours) {
    const { battle } = this.match;
    const wait = battle.wait.you[index], damage = damageOf(battle, this.all, 'you', move), { you } = this.all;
    // Together with the companion it can be enough.
    const more = damage < battle.hp.foe && companionActs(battle, you) ? damageOf(battle, this.all, 'you', you.companion) : 0;
    const ends = damage + more >= battle.hp.foe;
    const [type, amount] = effectOf(move, damage) ?? [];
    // Healing stops at full health, so only what it really gives back is shown.
    const effect = type ? effectShort([type, type === 'heal' ? Math.min(amount, this.all.you.maxHp - battle.hp.you) : amount]) : '';
    const b = button([el('span', 'move__name', move.name),
      wait ? el('span', 'move__wait', `Ready in ${wait}`) : el('span', 'move__damage', el('strong', '', String(damage)), ends ? `${more ? ` +${more}` : ''} wins` : ' damage'),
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
    if (this.busy || this.over || this.match.battle.turn !== 'you') return;
    this.turn(index);
  }

  /** Lets the opponent act if it is up, and shows the result once there is one. */
  next() {
    const { battle } = this.match;
    if (this.over) return;
    if (battle.result) this.showResult();
    else if (this.match.problem) this.showProblem();
    else if (battle.turn === 'foe') this.turn();
    else this.render();
  }

  /** Plays your move, or without one the opponent's. */
  async turn(index) {
    const { node, match } = this; // another fight may have started by the time this turn has been shown
    const side = match.battle.turn, late = [];
    this.busy = true;
    if (side === 'foe' && !match.solo) {
      this.render();
      late.push(setTimeout(() => this.say(`${this.name} is choosing…`), 900), setTimeout(() => this.say(`${this.name} has not moved for a while. You can wait, or give up.`), 90_000));
    }
    this.bottom.querySelectorAll('.move').forEach((b, i) => {
      b.disabled = true;
      if (side === 'you' && i === index) b.classList.add('is-used');
    });
    const done = side === 'you' ? await match.play(index) : await match.theirs();
    late.forEach(clearTimeout);
    if (!this.active || this.node !== node) return;
    if (done) await this.show(side, this.all[side].moves[done.index], done.events);
    if (!this.active || this.node !== node) return;
    this.busy = false;
    this.render();
    if (done || !match.solo) this.next();
    // Not saved, so not played: the phone's storage is full.
    else if (side === 'foe') this.bottom.replaceChildren(el('div', 'actions', button('Try again', () => this.next(), 'button button--main')));
  }

  async show(side, move, events) {
    const { node } = this;
    const quick = settings.skipAnimations || quality.still;
    const wait = (ms) => new Promise((done) => setTimeout(done, quick ? ms * 0.55 : ms));
    const who = side === 'you' ? 'You use' : `${this.name} uses`;
    const { critical } = events[0], toward = side === 'you' ? -1 : 1, look = lookOf(move), { companion } = this.all[side];
    // An effect that a hit starts comes right after it.
    const caused = (i) => (events[i + 1]?.type === 'effect' ? events[i + 1] : null);
    const result = (i) => `${events[i].amount} damage${caused(i) ? `. ${effectShort([caused(i).effect, caused(i).amount])}` : ''}`;
    let last = look, joined = 0;
    this.say(`${who} ${move.name}: ${result(0)}`);
    for (const [i, e] of events.entries()) {
      if (!this.active || this.node !== node) return;
      const holder = this.bodies[e.to];
      if (e.type === 'effect') {
        if (!quick) mark(this.stage, holder, e.effect, last, 150); // the hit itself comes first
        continue;
      }
      if (e.type === 'hit') {
        if (!quality.still) strike(this.bodies[side], move.slot, toward, look);
        if (quick) await wait(120);
        else {
          attack(this.stage, this.bodies[side], holder, move, look, critical);
          if (look.sound) play(look.sound, look.hit / 1000, look.pitch);
          await wait(look.hit);
        }
        if (!this.active || this.node !== node) return;
        play(side === 'you' ? 'strike' : 'hurt');
        if (critical) {
          play('critical');
          this.say(`Critical hit! ${move.name}: ${result(i)}`);
        }
        if (caused(i)) play(caused(i).effect);
        if (critical) buzz([70, 30, 110]);
        else if (side === 'foe') buzz(35);
        if (!quality.still) this.shake(side === 'you' ? this.scene : this.node, (look.weight ?? 1) * (critical ? 2.2 : 1));
        if (side === 'foe') this.flash();
        if (!quality.still) flinch(holder, toward, look.recoil);
      } else if (e.type === 'companion') {
        last = strikeOf(companion.key);
        joined = 160;
        if (quick) await wait(300);
        else {
          leap(this.pets[side], holder, last);
          join(this.stage, this.pets[side], holder, last, cardOf(companion.key).rarity === 'legendary' ? rarityOf(cardOf(companion.key)).color : null);
          play(last.sound, last.hit / 1000);
          await wait(last.hit);
        }
        if (!this.active || this.node !== node) return;
        this.say(`${side === 'you' ? 'Your' : `${this.name}’s`} ${companion.name}: ${result(i)}`);
        play('nip');
        if (caused(i)) play(caused(i).effect);
        if (side === 'foe') buzz(20);
        if (!quality.still) flinch(holder, toward, 'shudder');
      } else {
        if (e.type === 'heal' && !quick) drain(this.stage, this.bodies[otherSide(e.to)], holder, 380);
        await wait(380);
        if (!this.active || this.node !== node) return;
        if (!quick) mark(this.stage, holder, e.type);
        if (e.type === 'mend') this.say(`${cardOf(this.match[e.to].passive).name}: ${e.to === 'you' ? 'you heal' : `${this.name} heals`} ${e.amount} health`);
        if (OVER_TIME[e.type]) this.say(`${OVER_TIME[e.type]}: ${e.to === 'you' ? 'you lose' : `${this.name} loses`} ${e.amount} health`);
        play(HEALS.includes(e.type) ? 'heal' : 'tick');
      }
      this.setHealth(e.to, this.hp[e.to] + (HEALS.includes(e.type) ? e.amount : -e.amount));
      this.number(holder, e);
    }
    await wait((side === 'you' ? 560 : 460) + (critical ? 450 : 0) + joined);
  }

  say(text) {
    this.log.replaceChildren(el('p', '', text));
  }

  number(target, { type, amount, critical }) {
    const n = el('span', `pop ${HEALS.includes(type) ? 'is-good' : ''}${critical ? 'is-critical' : ''}${type === 'companion' ? 'is-small' : ''}`, `${HEALS.includes(type) ? '+' : '−'}${amount}`, critical ? el('span', 'pop__critical', 'Critical!') : null);
    target.append(n);
    setTimeout(() => n.remove(), critical ? 1350 : 900);
  }

  shake(node, size = 1) {
    node.animate([0, -9, 7, -5, 3, 0].map((x) => ({ transform: `translateX(${x * size}px)` })), 260 * size ** 0.6);
  }

  flash() {
    this.hurt.animate([{ opacity: 0.75 }, { opacity: 0 }], 380);
  }

  showResult() {
    const { match } = this, { battle } = match, won = battle.result === 'won';
    this.over = true;
    this.net.hidden = true;
    this.quit.hidden = true;
    this.stage.classList.toggle('is-down', won);
    this.bodies.you.classList.add(won ? 'is-winner' : 'is-beaten');
    this.bodies.foe.classList.add(won ? 'is-beaten' : 'is-winner');
    // Against a player, both see the winner's celebration.
    const winner = won ? 'you' : 'foe', { cheer } = match[winner];
    if (cheer) {
      this.bodies[winner].classList.add('is-celebrating');
      celebrate(this.bodies[winner], cheer);
    }
    hush(3);
    play('fell');
    // The last win a level needs raises it at once.
    const { level } = game.state, raised = won && match.solo && level > battle.level;
    setTimeout(() => play(raised ? 'levelUp' : won ? 'win' : 'lose'), 320);
    if (raised && !this.reopened) buzz([80, 60, 80, 60, 240]);
    this.say(match.gaveUp === 'foe' ? `${this.name} gave up` : match.gaveUp ? 'You gave up' : won ? `${this.name} is beaten` : 'You were beaten');
    if (!match.solo) return this.showVersusResult(won);
    const mine = this.all.you.race, theirs = this.all.foe.race, as = aRace(mine);
    // How many wins over it with this race the level counted, this one included.
    const wins = battle.before + 1, paid = won && wins === WINS_EACH, { packs } = match.opponent.reward;
    const hints = [];
    if (raised) hints.push('This level is done. Opponents are now matched to your strength, and pay more shards.');
    else if (won && wins < WINS_EACH) hints.push([pips(wins), ` ${wins} of ${WINS_EACH} wins as ${as}`], `The last one also pays ${packText(packs)}.`);
    else if (won) hints.push(paid ? `${this.name} is done as ${as}.` : `You had already beaten ${this.name} ${WINS_EACH} times as ${as}.`, winsThisLevel(game.state) === WINS_PER_LEVEL ? nextGoal(game.state) : `Level ${level}: ${winsText(game.state)}`);
    else if (matchup(mine, theirs) < 1) hints.push(`${RACES[mine].name} is weak against ${RACES[theirs].name}, but ${this.name}’s race changes every fight.`);
    const canOpen = packCount(game.state) > 0 || canBuy(game.state, 'standard') > 0;
    const main = (yes) => `button ${yes ? 'button--main' : ''}`;
    const buttons = [button('Opponents', () => this.leave('battle')),
      canOpen ? button('Open packs', () => this.leave('packs'), main(won)) : button('Change cards', () => this.leave('character')),
      button('Fight again', () => this.repeat(), main(!won || !canOpen))];
    holdBack(...buttons);
    this.bottom.replaceChildren(
      el('div', `fight__result ${raised ? 'is-raised' : ''}`, el('h2', '', raised ? `Level ${level}!` : won ? 'You win' : 'You lose'),
        el('p', '', shardText(shardsFor(match.opponent, battle.level, won)), won ? '' : ' for a full battle', ...(paid ? [` and ${packText(packs)}`] : [])),
        ...hints.map((h) => el('p', 'fight__hint', ...[h].flat()))),
      el('div', 'actions', ...buttons),
    );
  }

  /** The same opponent once more, unless a friend was waiting for this fight to end. */
  repeat() {
    const { id } = this.match.opponent;
    this.leave('battle');
    if (!this.active) this.start(id);
  }

  // ---------- against another player ----------
  showVersusResult(won) {
    this.again = button('', () => this.leave('multiplayer', true), 'button button--main');
    this.bottom.replaceChildren(
      el('div', 'fight__result', el('h2', '', won ? 'You win' : 'You lose'), el('p', 'fight__hint', 'A friendly fight: nothing is won or lost.')),
      el('div', 'actions', button('Leave', () => this.leave('multiplayer')), this.again));
    this.changed();
  }

  showProblem() {
    this.over = true;
    this.quit.hidden = true;
    this.net.hidden = true;
    this.say('The fight has ended');
    this.bottom.replaceChildren(el('div', 'fight__result', el('p', 'fight__hint', this.match.problem)), el('div', 'actions', button('Leave', () => this.leave('multiplayer'), 'button button--main')));
  }

  /** The other player gave up, left or wants a rematch, or the connection changed. */
  changed() {
    const { match } = this;
    if (!this.active || match.solo) return;
    this.net.hidden = this.over || match.online;
    if (!this.over) {
      if (!this.busy && (match.battle.result || match.problem)) this.next();
      return;
    }
    if (!this.again?.isConnected) return;
    this.again.textContent = match.rematch ? 'Accept rematch' : 'Rematch';
    this.again.hidden = match.left;
    if (match.left) this.say(`${this.name} has left`);
    else if (match.rematch) this.say(`${this.name} wants a rematch`);
  }

  leave(tab, rematch = false) {
    if (!this.match.leave(rematch)) return;
    clearTimeout(this.waiting);
    this.active = false;
    this.node.close();
    this.node.remove();
    this.onDone(tab);
  }
}
