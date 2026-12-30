import { game } from './store.js';
import { playMusic, wake } from './audio.js';
import { packCount } from './core/game.js';
import { button, icon, toast } from './ui/dom.js';
import { chooseRace } from './ui/race.js';
import { el } from './ui/card.js';
import { detailsOpen } from './ui/details.js';
import { quality, watchFrames } from './ui/quality.js';
import { Fight } from './ui/fight.js';
import { Reveal } from './ui/reveal.js';
import { lobby, openInvite, resume } from './online/lobby.js';
import { multiplayerScreen } from './ui/versus.js';
import { battleScreen, characterScreen, collectionScreen, packsScreen } from './ui/screens.js';

const TABS = [
  { id: 'packs', name: 'Packs', icon: 'M5 3h14v4H5zM5 8.5h14V21H5zM12 11.5l2.6 3.2L12 18l-2.6-3.3z', screen: () => packsScreen({ onOpen: (type, count) => reveal.startTear(type, count), onBattle: () => goTo('battle') }) },
  { id: 'character', name: 'Character', icon: 'M12 2c4.500 0 7 3 7 7.500V15l-3 2v5H8v-5l-3-2V9.500C5 5 7.500 2 12 2zM8 10v2.500h3V10zM13 10v2.500h3V10z', screen: characterScreen },
  { id: 'battle', name: 'Battle', icon: 'M3 2l4 1 7.500 9-2 2L3.500 6zM21 2l-4 1L5.500 16.500l-2-1-1.500 1.500L4 19l-1 2 1 1 2-1 2 2 1.500-1.500-1-2L20.500 6zM15.500 14.500l1.500-1.500 4.500 5 .5 4-4-.5z', screen: () => battleScreen({ onFight: (foe) => fight.start(foe) }) },
  { id: 'collection', name: 'Collection', icon: 'M3 3h5.500v7.500H3zM10 3h5.500v7.500H10zM17 3h4v7.500h-4zM3 12.500h5.500V21H3zM10 12.500h5.500V21H10zM17 12.500h4V21h-4z', screen: collectionScreen },
  { id: 'multiplayer', name: 'Multiplayer', icon: 'M7 3a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM17 3a3.500 3.500 0 1 1 0 7 3.500 3.500 0 0 1 0-7zM1 21v-4.500C1 13.500 3.500 12 7 12c1.300 0 2.500.200 3.400.700L8.500 15.500l3.500 2-3 3.500zM23 21h-11l3.200-3.800-3.700-2.200 1.700-2.500C14.200 12.200 15.500 12 17 12c3.500 0 6 1.500 6 4.500z', screen: multiplayerScreen },
];
let tab = TABS[0];
const view = document.getElementById('view');
const nav = document.getElementById('tabs');

function renderTabs() {
  const packs = packCount(game.state);
  nav.replaceChildren(...TABS.map((t) => {
    const b = button([icon(t.icon), el('span', '', t.name)], () => {
      tab = t;
      render(true);
    }, 'tab');
    if (t.id === 'packs' && packs) b.append(el('span', 'tab__badge', packs > 99 ? '99+' : String(packs)));
    b.setAttribute('aria-current', t === tab ? 'page' : 'false');
    return b;
  }));
}

function render(fresh = false) {
  const scroller = () => view.querySelector('.grid, .loadout');
  const top = fresh ? 0 : scroller()?.scrollTop ?? 0;
  view.replaceChildren(tab.screen());
  if (top && scroller()) scroller().scrollTop = top;
  renderTabs();
}

function goTo(id) {
  tab = TABS.find((t) => t.id === id);
  render(true);
}

// A friend can join while this player opens a pack or fights someone else.
let ready = null;
function startReady() {
  if (!ready || reveal.active || fight.active || game.state.battle) return;
  goTo('multiplayer');
  fight.open(ready);
  ready = null;
}

const reveal = new Reveal({
  onDone: () => {
    render();
    startReady();
  },
});
const fight = new Fight({
  onDone: (id) => {
    playMusic('shop');
    goTo(id);
    startReady();
  },
});
lobby.onChange = () => tab.id === 'multiplayer' && !fight.active && render();
lobby.onMatch = () => fight.changed();
lobby.onReady = (match) => {
  ready = match;
  if (reveal.active || (fight.active && fight.match !== match)) toast(`${match.name} has joined your fight. It starts when you are done here.`);
  startReady();
};
game.onChange(() => {
  // There is one portrait, and a fight in progress is using it.
  if (!reveal.active && !fight.active && !game.state.battle) render();
});
game.onSaveError = () => toast('Your phone refused to save, so nothing was changed. Free some storage and try again.');
window.addEventListener('render', () => render());

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || e.target.closest?.('input') || document.querySelector('dialog[open]')) return;
  if (reveal.active) {
    if (reveal.key(e)) e.preventDefault();
    return;
  }
  const n = Number(e.key);
  if (n >= 1 && n <= TABS.length) {
    tab = TABS[n - 1];
    render(true);
  }
});

// Sound may only start after a tap, and phones pause it in the background.
for (const type of ['pointerup', 'keydown']) window.addEventListener(type, wake, { passive: true });

// iPhones ignore the viewport zoom limit, so block pinch zoom here too.
document.addEventListener('gesturestart', (e) => e.preventDefault());
// Boxes to type in keep their menu, for pasting.
document.addEventListener('contextmenu', (e) => e.target.closest?.('input') || e.preventDefault());

quality.apply();
watchFrames(() => reveal.active || fight.active || detailsOpen || tab.id === 'battle');
render(true);
if (game.testMode) import('./dev/panel.js').then((m) => m.startTestMode());
if (game.problem === 'blocked') toast('This browser is blocking storage, so progress cannot be saved here.');
else if (game.problem) toast('Your save was damaged, so a new game was started. The old file was kept.');
if (game.state.reveal) reveal.resume();
if (game.state.battle) fight.open();
if (!game.state.race && game.problem !== 'blocked') chooseRace();

/** A friend's link ends in #join= and a code. */
function followLink() {
  if (!location.hash.startsWith('#join=')) return;
  const link = location.hash;
  history.replaceState(null, '', location.pathname + location.search);
  if (!fight.active) goTo('multiplayer');
  openInvite(link);
}
resume();
followLink();
window.addEventListener('hashchange', followLink);

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  const saveArt = () => navigator.serviceWorker.ready.then((r) => r.active?.postMessage('save-art'));
  navigator.serviceWorker.addEventListener('controllerchange', saveArt); // a new version saves what changed
  navigator.serviceWorker.register('./sw.js').then(saveArt).catch(() => {});
}
