// The Multiplayer tab: making an invite, waiting for a friend, and joining one.
import { MOST_NAME, showCode, tidyName } from '../core/versus.js';
import { yourStrength } from '../core/strength.js';
import { RACES } from '../../data/races.js';
import { GAME } from '../../data/theme.js';
import { acceptInvite, cancelInvite, createInvite, lobby, openInvite } from '../online/lobby.js';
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
  const { state } = game, { phase, match, invite, friend, error } = lobby;
  const mine = state.race ? yourStrength(state) : 0;
  const top = el('header', 'topbar', el('p', 'topbar__title', 'Multiplayer'), button('Settings', openSettings, 'chip'));
  const stage = el('div', 'arena', bodyOf(state.loadout, 'Your', state.passive));
  const page = (title, texts, actions, extra = []) => el('section', 'screen versus', top, stage,
    el('div', 'versus__text', el('h1', '', title), ...texts.map((t) => (typeof t === 'string' ? el('p', '', t) : t)), ...(error ? [el('p', 'versus__error', error)] : [])),
    ...extra, el('div', 'actions', ...actions));

  if (!lobby.isOpen) return page('Not open yet', ['Fights against friends still need to be switched on for this game.'], []);
  if (game.testMode) return page('Real cards only', ['Leave test mode to fight other players.'], []);
  // Someone who was in a fight when the connection went can still get out.
  if (phase === 'busy') return page(lobby.text, match && !match.online ? ['There is no connection. Trying again…'] : [], match ? [button('Leave', cancelInvite)] : []);

  if (phase === 'waiting' && match) {
    const code = el('p', 'versus__code', showCode(match.code));
    const wait = el('p', 'versus__wait', match.online ? `Waiting for ${friend ?? 'your friend'}` : 'Connection lost. Trying again', '…');
    if (friend) return page('Rematch', [wait], [button('Cancel', cancelInvite)]);
    return page('Your invite', [code, wait, 'You can send it now and come back. The fight starts once you are both here.'],
      [button('Cancel', cancelInvite), button('Copy code', () => copy(showCode(match.code), 'Code')), button('Send invite', () => share(match.code), 'button button--main')]);
  }

  if (phase === 'invited') {
    const { host, code } = invite;
    return page(`${host.name} invites you`, [
      el('p', 'versus__strengths', 'Their strength ', el('b', '', String(host.strength)), ' · Yours ', el('b', '', String(mine))),
      'You see each other’s race once the fight starts.',
      ...(isApple() && !isInstalled() ? [`Do you play from your home screen? Open the game there and enter ${showCode(code)}, or you will fight with the cards of this browser.`] : []),
    ], [button('Not now', cancelInvite), button('Fight', acceptInvite, 'button button--main')]);
  }

  const name = el('input', 'name');
  Object.assign(name, { type: 'text', value: settings.name, maxLength: MOST_NAME, placeholder: 'Player', autocomplete: 'off', spellcheck: false });
  name.addEventListener('input', () => setSetting('name', name.value));
  name.addEventListener('change', () => (name.value = settings.name && tidyName(settings.name)));
  return page('Fight a friend', [`You are ${state.race ? `${/^[AO]/.test(RACES[state.race].name) ? 'an' : 'a'} ${RACES[state.race].name} with strength ${mine}` : 'not ready yet'}. Send an invite, and only the one who gets it can join.`],
    [button('Enter a code', askForCode), button('Invite a friend', createInvite, 'button button--main')],
    [el('label', 'versus__name', el('span', '', 'Name your friend sees'), name)]);
}
