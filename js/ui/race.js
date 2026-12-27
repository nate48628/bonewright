// Race emblems, match-ups, and the choice every new game starts with.
import { RACES } from '../../data/races.js';
import { matchup } from '../core/game.js';
import { play } from '../audio.js';
import { game } from '../store.js';
import { el } from './card.js';
import { button, icon } from './dom.js';

export function emblem(race) {
  const node = el('span', 'emblem', icon(RACES[race].icon));
  node.style.color = RACES[race].color;
  return node;
}
export const losesTo = (race) => Object.keys(RACES).find((r) => RACES[r].beats === race);

/** How the player's race fares against another, in one line. */
export function matchupLine(mine, theirs) {
  const deal = matchup(mine, theirs);
  if (deal === 1) return el('p', 'matchup', `Your ${RACES[mine].name}: an even match`);
  const good = deal > 1;
  return el('p', `matchup ${good ? 'is-good' : 'is-bad'}`, `Your ${RACES[mine].name}: ${good ? '▲ strong' : '▼ weak'}. You deal ×${deal}, and take ×${matchup(theirs, mine)}`);
}

export function chooseRace() {
  let picked = null;
  const confirm = button('Choose a race', () => {
    if (!picked || !game.commit((s) => void (s.race = picked))) return;
    play('equip');
    dialog.close();
  }, 'button button--main button--wide');
  confirm.disabled = true;
  const rows = Object.entries(RACES).map(([id, race]) => {
    const row = button([emblem(id), el('span', 'race__text', el('strong', '', race.name), el('span', '', race.text), el('span', 'race__match', `Beats ${RACES[race.beats].name}. Loses to ${RACES[losesTo(id)].name}.`))], () => {
      picked = id;
      for (const r of rows) r.setAttribute('aria-pressed', r === row);
      confirm.disabled = false;
      confirm.textContent = `Play as ${/^[aeiou]/i.test(race.name) ? 'an' : 'a'} ${race.name}`;
    }, 'race');
    row.setAttribute('aria-pressed', 'false');
    return row;
  });
  const dialog = el('dialog', 'full races', el('h1', '', 'Who are you?'), el('p', 'races__intro', 'Your race decides who you are strong against. It stays until you reset the game, and changes nothing else.'), el('div', 'races__list', ...rows), el('div', 'actions', confirm));
  dialog.setAttribute('aria-label', 'Choose your race');
  // This one has to be answered, so Escape does not close it.
  dialog.addEventListener('cancel', (e) => e.preventDefault());
  dialog.addEventListener('close', () => (game.state.race ? dialog.remove() : dialog.showModal()));
  document.querySelector('.app').append(dialog);
  dialog.showModal();
}
