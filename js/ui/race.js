// Race emblems, match-ups, and choosing your race.
import { RACES } from '../../data/races.js';
import { ATTUNED } from '../../data/balance.js';
import { raceOf } from '../core/copies.js';
import { matchup, setRace } from '../core/game.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { el, emblem } from './card.js';
import { button } from './dom.js';

export const losesTo = (race) => Object.keys(RACES).find((r) => RACES[r].beats === race);

/** How the player's race fares against another, in one line. */
export function matchupLine(mine, theirs) {
  const deal = matchup(mine, theirs);
  if (deal === 1) return el('p', 'matchup', `Your ${RACES[mine].name}: an even match`);
  const good = deal > 1;
  return el('p', `matchup ${good ? 'is-good' : 'is-bad'}`, `Your ${RACES[mine].name}: ${good ? '▲ strong' : '▼ weak'}. You deal ×${deal}, and take ×${matchup(theirs, mine)}`);
}

/** Asked on the first visit, where it needs an answer, and on request later. */
export function chooseRace() {
  const { race: now, cards } = game.state;
  let picked = now;
  const confirm = button('Choose a race', () => {
    if (!game.commit((s) => setRace(s, picked))) return;
    play('equip');
    dialog.close();
  }, 'button button--main');
  const a = (name) => `${/^[aeiou]/i.test(name) ? 'an' : 'a'} ${name}`;
  const show = () => {
    for (const r of rows) r.setAttribute('aria-pressed', r.dataset.race === picked);
    confirm.disabled = picked === now;
    if (picked) confirm.textContent = picked === now ? 'Your race' : `Play as ${a(RACES[picked].name)}`;
  };
  const rows = Object.entries(RACES).map(([id, race]) => {
    const mine = Object.keys(cards).filter((key) => raceOf(key) === id).length;
    const row = button([emblem(id), el('span', 'race__text', el('strong', '', race.name), el('span', '', now ? `You have ${mine} ${race.name} ${mine === 1 ? 'card' : 'cards'}.` : race.text), el('span', 'race__match', `Beats ${RACES[race.beats].name}. Loses to ${RACES[losesTo(id)].name}.`))], () => {
      picked = id;
      show();
    }, 'race');
    row.dataset.race = id;
    return row;
  });
  const dialog = el('dialog', 'full races', el('h1', '', now ? 'Change race' : 'Who are you?'), el('p', 'races__intro', `Cards attuned to your race are ${Math.round((ATTUNED - 1) * 100)}% stronger for you. You can change race whenever you like.`), el('div', 'races__list', ...rows), el('div', 'actions', ...(now ? [button('Back', () => dialog.close())] : []), confirm));
  show();
  dialog.setAttribute('aria-label', 'Choose your race');
  // The first choice has to be made, so Escape does not close it.
  dialog.addEventListener('cancel', (e) => game.state.race || e.preventDefault());
  dialog.addEventListener('close', () => (game.state.race ? dialog.remove() : dialog.showModal()));
  document.querySelector('.app').append(dialog);
  dialog.showModal();
}
