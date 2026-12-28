// Test mode panel. Loaded only after test mode is switched on, and it works on
// its own save.
import { CARDS } from '../../data/cards.js';
import { MAX_LEVEL } from '../../data/balance.js';
import { ITEMS } from '../../data/items.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { keyFor } from '../core/copies.js';
import { recordWin } from '../core/levels.js';
import { PACK_TYPES } from '../../data/odds.js';
import { RARITIES } from '../../data/theme.js';
import { game } from '../store.js';
import { el } from '../ui/card.js';
import { button, openPanel } from '../ui/dom.js';
import { quality } from '../ui/quality.js';
import { forcedRoll } from './forced.js';

let forced = null;
const every = () => CARDS.flatMap((c) => Object.keys(RACES).map((r) => keyFor(c.id, r)));

export function startTestMode() {
  const fps = el('span');
  setInterval(() => (fps.textContent = `${quality.fps} fps, slowest ${quality.slowest} ms${quality.lite ? ', auto effects' : ''}`), 1000);
  document.querySelector('.app').prepend(el('div', 'testbar', button('Test mode', open, 'chip'), fps));
}

/** Wins every fight that is left on this level. */
function finishLevel(s) {
  const { level, race: mine } = s;
  for (const race of Object.keys(RACES)) for (const foe of OPPONENTS) {
    if (s.level > level) continue;
    s.race = race;
    recordWin(s, foe.id);
  }
  s.race = mine;
}

function open() {
  const choices = [[null, 'Real odds'], ...RARITIES.map((r) => [r.id, r.name]), ['mixed', 'Every rarity']];
  const buttons = choices.map(([value, label]) => {
    const b = button(label, () => {
      forced = value;
      game.testRoll = value ? forcedRoll(value) : null;
      mark();
    }, 'chip');
    b.value = value ?? '';
    return b;
  });
  const mark = () => buttons.forEach((b) => b.setAttribute('aria-pressed', b.value === (forced ?? '')));
  mark();
  openPanel('Test mode', el('div', 'panel__scroll',
    el('p', '', 'This uses a separate save. Your real game is untouched.'),
    el('h2', '', 'Next packs contain'), el('div', 'chips', ...buttons),
    el('h2', '', 'Add'),
    el('div', 'actions actions--flat',
      button('10 of each pack', () => game.commit((s) => { for (const t of Object.keys(PACK_TYPES)) s.packs[t] += 10; })),
      button('1,000 shards', () => game.commit((s) => void (s.shards += 1000))),
      button('All shop items', () => game.commit((s) => void (s.items = ITEMS.map((i) => i.id))))),
    el('div', 'actions actions--flat',
      button('Unlock all cards', () => game.commit((s) => { for (const k of every()) s.cards[k] ??= 1; })),
      button('Max all cards', () => game.commit((s) => { for (const k of every()) s.cards[k] = MAX_LEVEL; }))),
    button('Finish this level', () => game.commit(finishLevel), 'button button--wide'),
    button('Leave test mode', () => game.setTestMode(false), 'button button--wide')));
}
