// Full-screen card details, opened from any grid.
import { CARD_BY_ID } from '../../data/cards.js';
import { MAX_LEVEL } from '../../data/balance.js';
import { equip } from '../core/game.js';
import { game } from '../store.js';
import { play } from '../audio.js';
import { shareLegend, when } from '../share.js';
import { comparison } from './compare.js';
import { el } from './card.js';
import { button, toast } from './dom.js';
import { FocusCard } from './focus-card.js';

let focus;
export let detailsOpen = false;

export function openDetails(id, { equipping = true } = {}) {
  const card = CARD_BY_ID.get(id);
  focus ??= new FocusCard();
  const info = el('div', 'info');
  const actions = el('div', 'actions');
  const dialog = el('dialog', 'full', focus.node, info, actions);
  dialog.setAttribute('aria-label', card.name);

  const render = () => {
    const level = game.state.cards[id];
    const { equipped, node } = comparison(game.state, id);
    const pulls = game.state.legends.filter((l) => l.id === id);
    info.replaceChildren(el('p', 'info__status', level >= MAX_LEVEL ? `Level ${level}, the highest` : `Level ${level} of ${MAX_LEVEL}. Each copy adds 5%.`), ...(pulls.length ? [el('p', 'info__pull', pulls.map((l) => `Pack ${l.pack}, ${when(l.date)}`).join('. '))] : []), node);
    actions.replaceChildren(
      button('Close', () => dialog.close()),
      ...(pulls.length ? [button('Share', () => shareLegend(pulls.at(-1)).catch(() => toast('The picture could not be made.')))] : []),
      ...(!equipping ? [] : [equipped ? Object.assign(button('Equipped', () => {}), { disabled: true }) : button('Equip', () => {
        if (!game.commit((s) => equip(s, id))) return;
        play('equip');
        render();
      }, 'button button--main')]),
    );
  };
  render();
  dialog.addEventListener('close', () => {
    detailsOpen = false;
    focus.clear();
    dialog.remove();
  });
  document.querySelector('.app').append(dialog);
  dialog.showModal();
  detailsOpen = true;
  focus.show(card, game.state.cards[id]);
}
