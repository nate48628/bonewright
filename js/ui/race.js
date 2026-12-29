// Race emblems, match-ups, and choosing your race.
import { RACES } from '../../data/races.js';
import { ATTUNED, WINS_EACH } from '../../data/balance.js';
import { raceOf } from '../core/copies.js';
import { matchup, setRace } from '../core/game.js';
import { timesBeaten } from '../core/levels.js';
import { bestStrength } from '../core/strength.js';
import { OPPONENTS } from '../../data/opponents.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { el, emblem } from './card.js';
import { button } from './dom.js';

const upper = (text) => text[0].toUpperCase() + text.slice(1);
export const losesTo = (race) => Object.keys(RACES).find((r) => RACES[r].beats === race);

/** "a Knight" or "an Orc". */
export const aRace = (race) => `${/^[aeiou]/i.test(RACES[race].name) ? 'an' : 'a'} ${RACES[race].name}`;

/** Names an opponent's race and how the player's fares against it, in one line. */
export function matchupLine(mine, theirs) {
  const deal = matchup(mine, theirs);
  if (deal === 1) return el('p', 'matchup', `${upper(aRace(theirs))}: an even match`);
  const good = deal > 1;
  return el('p', `matchup ${good ? 'is-good' : 'is-bad'}`, `${upper(aRace(theirs))}: ${good ? '▲' : '▼'} you deal ×${deal} and take ×${matchup(theirs, mine)}`);
}

/** Asked on the first visit, where it needs an answer, and on request later. */
export function chooseRace() {
  const { race: now, cards, level } = game.state;
  let picked = now;
  const confirm = button('Choose a race', () => {
    if (!game.commit((s) => setRace(s, picked))) return;
    play('equip');
    dialog.close();
  }, 'button button--main');
  const show = () => {
    for (const r of rows) r.setAttribute('aria-pressed', r.dataset.race === picked);
    confirm.disabled = picked === now;
    if (picked) confirm.textContent = picked === now ? 'Your race' : `Play as ${aRace(picked)}`;
  };
  // On the first visit every race would show the same number.
  const strength = now ? Object.fromEntries(Object.keys(RACES).map((id) => [id, bestStrength(game.state, id)])) : null;
  const top = strength && Math.max(...Object.values(strength));
  const rows = Object.entries(RACES).map(([id, race]) => {
    const mine = Object.keys(cards).filter((key) => raceOf(key) === id).length;
    const wins = OPPONENTS.reduce((sum, foe) => sum + timesBeaten(game.state, foe.id, id), 0);
    const row = button([emblem(id), el('span', 'race__text', el('span', 'race__name', el('strong', '', race.name), ...(strength ? [el('span', `race__strength ${strength[id] === top ? 'is-top' : ''}`, 'Strength ', el('b', '', String(strength[id])))] : [])), el('span', '', now ? `${mine} ${race.name} ${mine === 1 ? 'card' : 'cards'}. Level ${level}: ${wins} of ${OPPONENTS.length * WINS_EACH} wins.` : race.text), el('span', 'race__match', `Beats ${RACES[race.beats].name}. Loses to ${RACES[losesTo(id)].name}.`))], () => {
      picked = id;
      show();
    }, 'race');
    row.dataset.race = id;
    return row;
  });
  const bonus = Math.round((ATTUNED - 1) * 100);
  const dialog = el('dialog', 'full races', el('h1', '', now ? 'Change race' : 'Who are you?'), el('p', 'races__intro', now ? `Attuned cards are ${bonus}% stronger. Strength is what “Equip best” gives you as each race.` : `Cards attuned to your race are ${bonus}% stronger for you. You can change race whenever you like.`), el('div', 'races__list', ...rows), el('div', 'actions', ...(now ? [button('Back', () => dialog.close())] : []), confirm));
  show();
  dialog.setAttribute('aria-label', 'Choose your race');
  // The first choice has to be made, so Escape does not close it.
  dialog.addEventListener('cancel', (e) => game.state.race || e.preventDefault());
  dialog.addEventListener('close', () => (game.state.race ? dialog.remove() : dialog.showModal()));
  document.querySelector('.app').append(dialog);
  dialog.showModal();
}
