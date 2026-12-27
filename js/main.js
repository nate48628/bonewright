// Milestone 1: the card showcase.
import { CARDS } from '../data/cards.js';
import { GAME, RARITIES } from '../data/theme.js';
import { createCard, describe, el, rarityIcon, rarityOf } from './ui/card.js';
import { CardMotion } from './ui/motion.js';
import { Embers } from './ui/particles.js';
import { startFps } from './ui/fps.js';
import { settings, setSetting } from './settings.js';
import { startTilt, stopTilt, tilt } from './tilt.js';

const $ = (id) => document.getElementById(id);
const stage = $('stage');
const holder = $('holder');
const grid = $('grid');
const embers = new Embers($('embers'));
const motion = new CardMotion(stage, embers);
const view = { rarity: 'legendary', kind: 'part', grid: false };
let shownKey = '';
// Turned on for this visit when the phone cannot keep up with full effects.
let lite = false;
let slowSeconds = 0;

const current = () => CARDS.find((c) => c.rarity === view.rarity && c.kind === view.kind);

function buildControls() {
  for (const rarity of RARITIES) {
    const button = el('button', 'pick', rarityIcon(rarity), el('span', '', rarity.name));
    button.type = 'button';
    button.dataset.rarity = rarity.id;
    button.style.setProperty('--rarity', rarity.color);
    button.addEventListener('click', () => {
      view.rarity = rarity.id;
      render();
    });
    $('rarities').append(button);
  }
  for (const kind of ['part', 'ability']) {
    for (const rarity of RARITIES) {
      const card = CARDS.find((c) => c.rarity === rarity.id && c.kind === kind);
      const button = el('button', 'thumb', createCard(card, 'thumb'));
      button.type = 'button';
      button.setAttribute('aria-label', `${card.name}, ${rarity.name}, ${describe(card)}`);
      button.addEventListener('click', () => {
        Object.assign(view, { rarity: rarity.id, kind, grid: false });
        render();
      });
      grid.append(button);
    }
  }
}

function setButton(id, label, pressed) {
  $(id).querySelector('span').textContent = label;
  if (pressed !== undefined) $(id).setAttribute('aria-pressed', pressed);
}

function render() {
  document.documentElement.classList.toggle('low-effects', settings.lowEffects);
  document.documentElement.classList.toggle('lite', lite);
  stage.hidden = view.grid;
  grid.hidden = !view.grid;
  $('rarities').hidden = view.grid;
  $('kind').disabled = view.grid;

  setButton('kind', view.kind === 'part' ? 'See ability' : 'See body part');
  setButton('size', view.grid ? 'Full size' : 'Thumbnails');
  setButton('tilt', tilt.active ? 'Tilt on' : 'Tilt off', tilt.active);
  setButton('effects', settings.lowEffects ? 'Low effects' : lite ? 'Auto effects' : 'Full effects', !settings.lowEffects);
  for (const b of $('rarities').children) b.setAttribute('aria-pressed', b.dataset.rarity === view.rarity);

  const card = current();
  if (view.grid) {
    motion.setCard(null);
    shownKey = '';
  } else {
    const key = `${card.id}|${settings.lowEffects}`;
    if (key !== shownKey) {
      const node = createCard(card);
      node.classList.add('is-arriving');
      holder.replaceChildren(node);
      motion.setCard(node, card);
      shownKey = key;
    }
  }
  stage.style.setProperty('--rarity', rarityOf(card).color);
  embers.setActive(!view.grid && card.rarity === 'legendary' && !settings.lowEffects && !lite);
}

let toastTimer;
function toast(text) {
  $('toast').textContent = text;
  $('toast').classList.add('is-shown');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => $('toast').classList.remove('is-shown'), 4500);
}

const TILT_HELP = {
  insecure: 'Tilt needs an https:// address. Drag the card instead.',
  denied: 'Motion access was not allowed. Close the page fully and reopen it to be asked again.',
  missing: 'No motion sensor found. Drag the card instead.',
};

async function toggleTilt() {
  if (tilt.active) {
    stopTilt();
  } else {
    const result = await startTilt();
    if (result !== 'on') toast(TILT_HELP[result]);
  }
  render();
}

function step(by) {
  const i = RARITIES.findIndex((r) => r.id === view.rarity);
  view.rarity = RARITIES[(i + by + RARITIES.length) % RARITIES.length].id;
  render();
}

const toggleKind = () => {
  view.kind = view.kind === 'part' ? 'ability' : 'part';
  render();
};
const toggleSize = () => {
  view.grid = !view.grid;
  render();
};
const toggleEffects = () => {
  setSetting('lowEffects', !settings.lowEffects);
  render();
};

buildControls();
$('kind').addEventListener('click', toggleKind);
$('size').addEventListener('click', toggleSize);
$('effects').addEventListener('click', toggleEffects);
$('tilt').addEventListener('click', toggleTilt);
$('version').textContent = `${GAME.title} ${GAME.version}`;

window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (key === 't') toggleSize();
  else if (key === 'e') toggleEffects();
  else if (!view.grid && key === 'arrowright') step(1);
  else if (!view.grid && key === 'arrowleft') step(-1);
  else if (!view.grid && (key === 'arrowup' || key === 'arrowdown')) toggleKind();
  else return;
  e.preventDefault();
});

new ResizeObserver(() => {
  motion.measure();
  if (embers.on) embers.resize();
}).observe(stage);

// iPhones ignore the viewport zoom limit, so block pinch zoom here too.
document.addEventListener('gesturestart', (e) => e.preventDefault());
document.addEventListener('contextmenu', (e) => e.preventDefault());

startFps($('fps'), (fps) => {
  if (lite || settings.lowEffects || view.grid) return;
  slowSeconds = fps < 45 ? slowSeconds + 1 : 0;
  if (slowSeconds < 3) return;
  lite = true;
  render();
});
render();

if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
