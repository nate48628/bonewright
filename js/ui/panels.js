// Settings and the odds page.
import { CRIT_CHANCE, CRIT_DAMAGE } from '../../data/balance.js';
import { GAME, RARITIES } from '../../data/theme.js';
import { RACES } from '../../data/races.js';
import { PACK_TYPES } from '../../data/odds.js';
import { OPPONENTS } from '../../data/opponents.js';
import { oddsFor } from '../core/packs.js';
import { newGame } from '../core/game.js';
import { exportSave, importSave } from '../core/save.js';
import { playMusic } from '../audio.js';
import { settings, setSetting } from '../settings.js';
import { giveFile } from '../share.js';
import { game } from '../store.js';
import { startTilt, stopTilt, tilt } from '../tilt.js';
import { el, rarityIcon } from './card.js';
import { button, openPanel, toast } from './dom.js';
import { quality } from './quality.js';
import { openServers } from './servers.js';

const percent = (n) => `${Number((n * 100).toFixed(4))}%`;

function atLeastOne(odds, size) {
  const chance = 1 - (1 - odds) ** size;
  return chance > 0.9999 ? 'over 99.99%' : percent(Number(chance.toFixed(4)));
}

export function openOdds() {
  const tables = Object.entries(PACK_TYPES).map(([type, { name, size, price }]) => {
    const odds = oddsFor(type);
    const rows = RARITIES.filter((r) => odds[r.id] > 0).map((r) => {
      const row = el('tr', '', el('th', '', rarityIcon(r), r.name), el('td', '', percent(odds[r.id])), el('td', '', atLeastOne(odds[r.id], size)));
      row.style.setProperty('--rarity', r.color);
      return row;
    });
    return el('section', 'odds', el('h2', '', name), el('p', '', `${size} cards. ${price} shards${OPPONENTS.some((o) => o.reward.packs[type]) ? ', or won in battle' : ''}${type === 'gilded' ? ' and by finishing card sets' : ''}.${odds.common ? '' : ' Every card is Uncommon or better.'}`), el('table', '', el('thead', '', el('tr', '', el('th', '', 'Rarity'), el('td', '', 'Each card'), el('td', '', 'At least 1 in a pack'))), el('tbody', '', ...rows)));
  });
  const criticals = el('section', 'odds', el('h2', '', 'Critical hits'), el('p', '', `Each hit has this chance to deal ×${CRIT_DAMAGE} damage, set by the rarity of the body part it comes from. A basic attack uses your arms. Opponents follow the same rule.`),
    el('table', '', el('tbody', '', ...RARITIES.filter((r) => CRIT_CHANCE[r.id]).map((r) => {
      const row = el('tr', '', el('th', '', rarityIcon(r), r.name), el('td', '', percent(CRIT_CHANCE[r.id])));
      row.style.setProperty('--rarity', r.color);
      return row;
    }))));
  openPanel('Odds', el('div', 'panel__scroll', el('p', '', `Every card is its own random roll. Past packs, your collection and time played change nothing, and nothing is promised beyond what is listed here. Within a rarity, every card is equally likely. Each card is then attuned to one of the ${Object.keys(RACES).length} races at random, each with the same chance (${percent(1 / Object.keys(RACES).length)}), whatever your own race is.`), ...tables, criticals));
}

const TILT_HELP = {
  insecure: 'Tilt needs an https:// address. Drag the card instead.',
  denied: 'Motion access was not allowed. Close the game fully and reopen it to be asked again.',
  missing: 'No motion sensor found. Drag the card instead.',
};

let versionTaps = 0;
export function openSettings() {
  const list = el('div', 'panel__scroll');
  const toggle = (label, isOn, change) => {
    const state = el('span', 'toggle__state');
    const b = button([el('span', '', label), state], async () => {
      await change();
      list.dispatchEvent(new Event('settings')); // some switches change another
    }, 'toggle');
    const show = () => {
      state.textContent = isOn() ? 'On' : 'Off';
      b.setAttribute('aria-pressed', isOn());
    };
    show();
    list.addEventListener('settings', show);
    return b;
  };
  const flip = (key) => () => setSetting(key, !settings[key]);
  const file = el('input');
  file.type = 'file';
  file.accept = '.json,application/json';
  file.hidden = true;
  file.addEventListener('change', async () => {
    const chosen = file.files[0];
    file.value = '';
    if (!chosen) return;
    try {
      const state = importSave(await chosen.text());
      confirmFirst('Replace your game?', `The file has ${Object.keys(state.cards).length} cards and ${state.opened} opened packs. Your current game on this device will be replaced.`, 'Replace', () => game.replace(state) && location.reload());
    } catch (error) {
      toast(error.message);
    }
  });
  const version = button(`${GAME.title} ${GAME.version}`, () => {
    if (++versionTaps < 7) return;
    versionTaps = 0;
    game.setTestMode(!game.testMode);
  }, 'version');
  list.append(
    toggle('Sound', () => settings.sound, () => {
      flip('sound')();
      playMusic();
    }),
    toggle('Music', () => settings.sound && settings.music, () => {
      // Asking for music with the sound off means wanting both.
      const on = !(settings.sound && settings.music);
      setSetting('music', on);
      if (on) setSetting('sound', true);
      playMusic();
    }),
    toggle('Vibration', () => settings.vibration, flip('vibration')),
    toggle('Pack animations', () => !settings.skipAnimations, flip('skipAnimations')),
    toggle('Full effects', () => !settings.lowEffects, () => {
      flip('lowEffects')();
      quality.apply();
    }),
    toggle('Tilt to move foil', () => tilt.active, async () => {
      if (tilt.active) return stopTilt();
      const result = await startTilt();
      if (result !== 'on') toast(TILT_HELP[result]);
    }),
    el('h2', '', 'Your save'),
    el('p', '', 'Your game is stored only on this device. Export a copy to back it up or move it.'),
    el('div', 'actions actions--flat', button('Export', () => giveFile(new Blob([exportSave(game.state)], { type: 'application/json' }), 'bone-er-battles-save.json', `${GAME.title} save`)), button('Import', () => file.click())),
    file,
    button('Reset game', () => confirmFirst('Reset the game?', 'This deletes every card, pack and shard on this device. It cannot be undone, unless you export a copy first.', 'Delete everything', () => game.replace(newGame()) && location.reload()), 'button button--wide button--danger'),
    el('h2', '', 'Multiplayer'),
    button('Check multiplayer', openServers, 'button button--wide'),
    ...(navigator.vibrate ? [] : [el('p', 'note', 'This device does not support vibration.')]),
    version,
  );
  openPanel('Settings', list);
}

export function confirmFirst(title, text, action, run) {
  const dialog = openPanel(title, [el('p', '', text), button(action, () => {
    dialog.close();
    run();
  }, 'button button--wide button--danger')], { className: 'panel--small' });
}
