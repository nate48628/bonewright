import { game } from './store.js';
import { playMusic, wake } from './audio.js';
import { fillRaces, packCount } from './core/game.js';
import { button, icon, toast } from './ui/dom.js';
import { chooseRace } from './ui/race.js';
import { el } from './ui/card.js';
import { detailsOpen } from './ui/details.js';
import { quality, watchFrames } from './ui/quality.js';
import { Fight } from './ui/fight.js';
import { Reveal } from './ui/reveal.js';
import { battleScreen, characterScreen, collectionScreen, packsScreen } from './ui/screens.js';

const TABS = [
  { id: 'packs', name: 'Packs', icon: 'M5 3h14v4H5zM5 8.5h14V21H5zM12 11.5l2.6 3.2L12 18l-2.6-3.3z', screen: () => packsScreen({ onOpen: (type) => reveal.startTear(type) }) },
  { id: 'character', name: 'Character', icon: 'M12 2c4.500 0 7 3 7 7.500V15l-3 2v5H8v-5l-3-2V9.500C5 5 7.500 2 12 2zM8 10v2.500h3V10zM13 10v2.500h3V10z', screen: characterScreen },
  { id: 'battle', name: 'Battle', icon: 'M3 2l4 1 7.500 9-2 2L3.500 6zM21 2l-4 1L5.500 16.500l-2-1-1.500 1.500L4 19l-1 2 1 1 2-1 2 2 1.500-1.500-1-2L20.500 6zM15.500 14.500l1.500-1.500 4.500 5 .5 4-4-.5z', screen: () => battleScreen({ onFight: (foe) => fight.start(foe) }) },
  { id: 'collection', name: 'Collection', icon: 'M3 3h5.500v7.500H3zM10 3h5.500v7.500H10zM17 3h4v7.500h-4zM3 12.500h5.500V21H3zM10 12.500h5.500V21H10zM17 12.500h4V21h-4z', screen: collectionScreen },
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

const reveal = new Reveal({ onDone: () => render() });
const fight = new Fight({
  onDone: (id) => {
    playMusic('shop');
    tab = TABS.find((t) => t.id === id);
    render(true);
  },
});
game.onChange(() => {
  // There is one portrait, and a fight in progress is using it.
  if (!reveal.active && !fight.active && !game.state.battle) render();
});
game.onSaveError = () => toast('Your phone refused to save, so nothing was changed. Free some storage and try again.');
window.addEventListener('render', () => render());

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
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
document.addEventListener('contextmenu', (e) => e.preventDefault());

// Opponents draw their races once, and the result is saved.
if (fillRaces(game.state) && game.problem !== 'blocked') game.commit(() => true);

quality.apply();
watchFrames(() => reveal.active || fight.active || detailsOpen || tab.id === 'battle');
render(true);
if (game.testMode) import('./dev/panel.js').then((m) => m.startTestMode());
if (game.problem === 'blocked') toast('This browser is blocking storage, so progress cannot be saved here.');
else if (game.problem) toast('Your save was damaged, so a new game was started. The old file was kept.');
if (game.state.reveal) reveal.resume();
if (game.state.battle) fight.open();
if (!game.state.race && game.problem !== 'blocked') chooseRace();

navigator.storage?.persist?.().catch(() => {});
if ('serviceWorker' in navigator) {
  navigator.serviceWorker.register('./sw.js').then(() => navigator.serviceWorker.ready).then((r) => r.active?.postMessage('save-art')).catch(() => {});
}
