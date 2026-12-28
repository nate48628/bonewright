// The Multiplayer tab: making an invite, waiting for a friend, and joining one.
import { MOST_NAME, showCode, tidyName } from '../core/versus.js';
import { yourStrength } from '../core/strength.js';
import { RACES } from '../../data/races.js';
import { GAME } from '../../data/theme.js';
import { acceptInvite, cancel, createInvite, lobby, openInvite } from '../online/lobby.js';
import { settings, setSetting } from '../settings.js';
import { game } from '../store.js';
import { bodyOf } from './body.js';
import { el } from './card.js';
import { button, toast } from './dom.js';
import { openSettings } from './panels.js';

export const inviteLink = (code) => {
  const url = new URL(location.href);
  url.search = '';
  url.hash = `join=${code}`;
  return url.href;
};
const isInstalled = () => navigator.standalone === true || matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const isApple = () => /iPhone|iPad|iPod/.test(navigator.userAgent);

const copy = (text, what) => navigator.clipboard.writeText(text).then(() => toast(`${what} copied.`), () => toast('Copying was not allowed. Press and hold the code instead.'));

async function share(code) {
  const text = `Fight me in ${GAME.title}! Code: ${showCode(code)}`, url = inviteLink(code);
  if (!navigator.share) return copy(`${text}\n${url}`, 'Invite');
  try {
    await navigator.share({ title: GAME.title, text, url });
  } catch (error) {
    if (error.name !== 'AbortError') copy(`${text}\n${url}`, 'Invite');
  }
}

/** Typed at the top of the screen, where the phone's keyboard cannot cover it. */
function askForCode() {
  const input = el('input', 'code');
  Object.assign(input, { type: 'text', placeholder: 'ABCD-2345', autocomplete: 'off', autocapitalize: 'characters', spellcheck: false, enterKeyHint: 'go' });
  input.setAttribute('aria-label', 'Invite code');
  const go = () => {
    dialog.close();
    openInvite(input.value);
  };
  input.addEventListener('keydown', (e) => e.key === 'Enter' && go());
  const paste = button('Paste', async () => {
    try {
      input.value = await navigator.clipboard.readText();
    } catch {
      input.focus();
      toast('Pasting was not allowed here. Press and hold the box instead.');
    }
  });
  const dialog = el('dialog', 'full joining', el('h1', '', 'Join a fight'), el('p', '', 'Enter the code your friend sent you, or paste the whole invite.'), input,
    el('div', 'actions actions--flat', button('Back', () => dialog.close()), ...(navigator.clipboard?.readText ? [paste] : []), button('Join', go, 'button button--main')));
  dialog.setAttribute('aria-label', 'Join a fight');
  dialog.addEventListener('close', () => dialog.remove());
  document.querySelector('.app').append(dialog);
  dialog.showModal();
  input.focus();
}

export function multiplayerScreen() {
  const { state } = game, { match, error } = lobby;
  const mine = state.race ? yourStrength(state) : 0;
  const top = el('header', 'topbar', el('p', 'topbar__title', 'Multiplayer'), button('Settings', openSettings, 'chip'));
  const stage = el('div', 'arena', bodyOf(state.loadout, 'Your', state.passive));
  const page = (title, texts, actions, extra = []) => el('section', 'screen versus', top, stage,
    el('div', 'versus__text', el('h1', '', title), ...texts.map((t) => (typeof t === 'string' ? el('p', '', t) : t)), ...(error ? [el('p', 'versus__error', error)] : [])),
    ...extra, el('div', 'actions', ...actions));

  if (!lobby.isOpen) return page('Not here', ['Multiplayer needs the https:// address of the game, and an up-to-date browser.'], []);
  if (game.testMode) return page('Real cards only', ['Leave test mode to fight other players.'], []);

  if (!match) {
    const name = el('input', 'name');
    Object.assign(name, { type: 'text', value: settings.name, maxLength: MOST_NAME, placeholder: 'Player', autocomplete: 'off', spellcheck: false });
    name.addEventListener('input', () => setSetting('name', name.value));
    name.addEventListener('change', () => (name.value = settings.name && tidyName(settings.name)));
    return page('Fight a friend', [`You are ${state.race ? `${/^[AO]/.test(RACES[state.race].name) ? 'an' : 'a'} ${RACES[state.race].name} with strength ${mine}` : 'not ready yet'}. Send an invite, and only the one who gets it can join.`],
      [button('Enter a code', askForCode), button('Invite a friend', createInvite, 'button button--main')],
      [el('label', 'versus__name', el('span', '', 'Name your friend sees'), name)]);
  }

  const { phase, code, opponent, online, slow } = match;
  /** What the game is waiting for, and more about it once it takes long. */
  const wait = (text, more) => [
    el('p', 'versus__wait', online ? text : 'Connecting…'),
    ...(online ? (more ? [more] : []) : slow ? ['Is this phone online? Settings > Check multiplayer shows what it can reach.'] : []),
  ];
  if (phase === 'looking') {
    return page('Joining a fight', slow ? wait('No answer yet', `Is ${showCode(code)} right? Your friend may have to open the game once. This keeps trying.`) : wait('Looking for the invite…'), [button('Cancel', cancel)]);
  }
  if (phase === 'invited') {
    return page(`${opponent.name} invites you`, [
      el('p', 'versus__strengths', 'Their strength ', el('b', '', String(opponent.strength)), ' · Yours ', el('b', '', String(mine))),
      'You see each other’s race once the fight starts.',
      ...(isApple() && !isInstalled() ? [`Do you play from your home screen? Open the game there and enter ${showCode(code)}, or you will fight with the cards of this browser.`] : []),
    ], [button('Not now', cancel), button('Fight', acceptInvite, 'button button--main')]);
  }
  if (!opponent) {
    return page('Your invite', [el('p', 'versus__code', showCode(code)), ...wait('Waiting for your friend…', 'You can send it now and come back. The fight starts once you are both here.')],
      [button('Cancel', cancel), button('Copy code', () => copy(showCode(code), 'Code')), button('Send invite', () => share(code), 'button button--main')]);
  }
  const isRematch = match.mine.n > 1;
  return page(isRematch ? 'Rematch' : match.isHost ? `${opponent.name} has joined` : 'You are in',
    wait(`Waiting for ${opponent.name}…`, isRematch ? null : 'The fight starts once you are both here.'), [button('Leave', cancel)]);
}
