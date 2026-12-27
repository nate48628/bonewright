// The game level: how far along it is, and what it means.
import { LEVEL_REWARD } from '../../data/balance.js';
import { OPPONENTS } from '../../data/opponents.js';
import { RACES } from '../../data/races.js';
import { beatenWith, healthScale, WINS_PER_LEVEL, winsThisLevel } from '../core/levels.js';
import { game } from '../store.js';
import { el, emblem } from './card.js';
import { button, icon, openPanel } from './dom.js';

const TICK = 'M9.500 19.500L2 12l2.700-2.700 4.800 4.800L19.300 4.300 22 7z';

export const winsText = (state) => `${winsThisLevel(state)} of ${WINS_PER_LEVEL} wins`;

/** An emblem for each race, lit if the player has beaten this opponent with it. */
export function racesBeaten(foe) {
  const done = beatenWith(game.state, foe.id);
  const node = el('p', 'beaten', ...Object.keys(RACES).map((race) => {
    const mark = emblem(race);
    if (!done.includes(race)) mark.classList.add('is-left');
    return mark;
  }));
  node.setAttribute('role', 'img');
  node.setAttribute('aria-label', done.length ? `Beaten on this level as ${done.map((r) => RACES[r].name).join(', ')}` : 'Not beaten on this level yet');
  return node;
}

export function levelButton() {
  const { level } = game.state;
  const share = el('span', 'level__bar', el('span', 'level__fill'));
  share.firstChild.style.transform = `scaleX(${winsThisLevel(game.state) / WINS_PER_LEVEL})`;
  const b = button([el('strong', '', `Level ${level}`), el('span', 'level__wins', winsText(game.state)), share], openProgress, 'level');
  b.setAttribute('aria-label', `Level ${level}, ${winsText(game.state)}. Show progress`);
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
      const done = beatenWith(state, foe.id), name = el('th', '', foe.name);
      name.scope = 'row';
      return el('tr', '', name, ...races.map((r) => {
        const cell = el('td', done.includes(r) ? 'is-done' : '', done.includes(r) ? icon(TICK) : '');
        cell.setAttribute('aria-label', done.includes(r) ? 'beaten' : 'to do');
        return cell;
      }));
    })));
  const more = Math.round(LEVEL_REWARD * (level - 1) * 100);
  openPanel(`Level ${level}`, el('div', 'panel__scroll',
    el('p', '', `Beat all five opponents with each of the five races to reach level ${level + 1}. They will then be matched to how strong you have become.`),
    table,
    el('p', 'progress__wins', winsText(state)),
    el('p', 'note', rival
      ? `Opponents are matched to a strength of ${rival}: the average of your best cards for all five races when this level began. Wins pay ${more}% more than on level 1.${healthScale(rival) > 1 ? ` You and they have ×${healthScale(rival)} health, because stronger cards would make fights too short.` : ''}`
      : 'On level 1 opponents are the same for everyone.')));
}
