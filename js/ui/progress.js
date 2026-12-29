// The game level: how far along it is, and what it means.
import { LEVEL_REWARD, WINS_EACH } from '../../data/balance.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { cardsNeeded, healthScale, timesBeaten, WINS_PER_LEVEL, winsThisLevel } from '../core/levels.js';
import { game } from '../store.js';
import { el, emblem } from './card.js';
import { button, icon, openPanel } from './dom.js';
import { packPictures } from './prize.js';

const TICK = 'M9.500 19.500L2 12l2.700-2.700 4.800 4.800L19.300 4.300 22 7z';
export const tick = () => icon(TICK);

/** One dot for each win that counts, or numbers if there are too many for dots. */
export const pips = (wins) => (WINS_EACH > 5 ? el('span', 'pips', `${wins}/${WINS_EACH}`) : el('span', 'pips', ...Array.from({ length: WINS_EACH }, (_, i) => el('i', i < wins ? 'is-won' : ''))));

export function bar(share) {
  const node = el('span', 'progressbar', el('span', 'progressbar__fill'));
  node.firstChild.style.transform = `scaleX(${Math.min(1, share)})`;
  return node;
}

export const winsText = (state) => `${winsThisLevel(state)} of ${WINS_PER_LEVEL} wins`;

/** The two things a level takes, each as text and how much of it is done, from 0 to 1. */
function goals(state) {
  const cards = cardsNeeded(state.level), found = Math.min(cards, state.found.length);
  return [[winsText(state), winsThisLevel(state) / WINS_PER_LEVEL], [`${found} of ${cards} cards`, found / cards]];
}

/** What the level still needs, in one line: cards first, since only packs give those. */
export function nextGoal(state) {
  const cards = cardsNeeded(state.level) - state.found.length, wins = WINS_PER_LEVEL - winsThisLevel(state);
  return `Level ${state.level + 1} needs ${cards > 0 ? `${cards} more new ${cards === 1 ? 'card' : 'cards'}` : `${wins} more ${wins === 1 ? 'win' : 'wins'}`}.`;
}

/** Every race, with the wins it has over this opponent on this level. */
export function racesBeaten(foe) {
  const { state } = game, wins = Object.keys(RACES).map((race) => [race, timesBeaten(state, foe.id, race)]);
  const node = el('p', 'beaten', ...wins.map(([race, n]) => el('span', `beaten__race ${n ? '' : 'is-left'} ${race === state.race ? 'is-yours' : ''}`, emblem(race), pips(n))));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', `Wins on this level: ${wins.map(([race, n]) => `${RACES[race].name} ${n} of ${WINS_EACH}`).join(', ')}`);
  return node;
}

export function levelButton() {
  const { level } = game.state, both = goals(game.state);
  const b = button([el('strong', '', `Level ${level}`), ...both.flatMap(([text, share]) => [el('span', 'level__goal', text), bar(share)])], openProgress, 'level');
  b.setAttribute('aria-label', `Level ${level}, ${both.map(([text]) => text).join(', ')}. Show progress`);
  return b;
}

function openProgress() {
  const { state } = game, { level, rival } = state;
  const races = Object.keys(RACES);
  const table = el('table', 'progress',
    el('thead', '', el('tr', '', el('td'), ...races.map((r) => {
      const cell = el('th', '', emblem(r), el('span', '', RACES[r].name));
      cell.scope = 'col';
      return cell;
    }))),
    el('tbody', '', ...OPPONENTS.map((foe) => {
      const name = el('th', '', foe.name, packPictures(foe.reward.packs));
      name.scope = 'row';
      return el('tr', '', name, ...races.map((r) => {
        const wins = timesBeaten(state, foe.id, r), done = wins === WINS_EACH;
        const cell = el('td', done ? 'is-done' : '', done ? tick() : pips(wins));
        cell.setAttribute('aria-label', `${wins} of ${WINS_EACH} wins`);
        return cell;
      }));
    })));
  const more = Math.round(LEVEL_REWARD * (level - 1) * 100);
  openPanel(`Level ${level}`, el('div', 'panel__scroll',
    el('p', '', `To reach level ${level + 1}, beat every opponent ${WINS_EACH} times with each race and find ${cardsNeeded(level)} different cards. The last win in a square also pays the packs next to the name.`),
    table,
    el('div', 'goals', ...goals(state).map(([text, share]) => el('p', share < 1 ? '' : 'is-done', el('span', '', text), bar(share)))),
    el('p', 'note', rival
      ? `Opponents are matched to a strength of ${rival}: the average of your best cards for all five races when this level began. Wins pay ${more}% more shards than on level 1.${healthScale(rival) > 1 ? ` You and they have ×${healthScale(rival)} health, because stronger cards would make fights too short.` : ''}`
      : 'On level 1 opponents are the same for everyone. After that they are matched to how strong you have become.')));
}
