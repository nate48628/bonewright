// Settings > Check multiplayer: which message servers this phone can use right now.
import { MQTT, NOSTR, NOSTR_USED } from '../../data/online.js';
import { GAME } from '../../data/theme.js';
import { checkServers } from '../online/check.js';
import { lobby } from '../online/lobby.js';
import { el } from './card.js';
import { button, openPanel, toast } from './dom.js';

const describe = ({ works, ms, keeps }) => (works ? `Works, ${ms} ms${keeps ? '' : ', live only'}` : 'No answer');

export function openServers() {
  if (!lobby.isOpen) return toast('Multiplayer needs the https:// address of the game, and an up-to-date browser.');
  const all = MQTT.length + NOSTR.length, used = MQTT.length + NOSTR_USED, results = [], stop = new AbortController();
  const summary = el('p', 'servers__summary', 'Sending a test message through every server…');
  const list = el('ul', 'servers');
  const copy = button('Copy the result', () => navigator.clipboard.writeText([`${GAME.title} ${GAME.version}: ${summary.textContent}`, ...results.map((r) => `${r.name}: ${describe(r)}`)].join('\n'))
    .then(() => toast('Result copied.'), () => toast('Copying was not allowed.')));
  copy.disabled = true;
  openPanel('Check multiplayer', el('div', 'panel__scroll', summary, list, copy), { onClose: () => stop.abort() });
  checkServers((result) => {
    results.push(result);
    list.append(el('li', result.works ? 'is-good' : '', el('span', '', result.name), el('span', 'servers__state', describe(result))));
    const good = results.filter((r) => r.works).length, done = results.length === all;
    copy.disabled = !done;
    if (!done) summary.textContent = `${good} work so far. Checked ${results.length} of ${all}…`;
    else if (good) summary.textContent = `${good} of ${all} servers work. A fight uses ${used} of them at once, and one is enough.${results.some((r) => r.works && !r.keeps) ? ' “Live only” ones need both games open.' : ''}`;
    else summary.textContent = 'No server can be reached from here. Try mobile data instead of Wi-Fi, or the other way round.';
  }, stop.signal);
}
