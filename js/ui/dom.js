import { el } from './card.js';
import { play } from '../audio.js';

export function button(label, onClick, className = 'button') {
  const node = el('button', className, ...[label].flat());
  node.type = 'button';
  node.addEventListener('click', () => {
    play('tap');
    onClick(node);
  });
  return node;
}

/** Somebody who is still tapping quickly must not press what has only just appeared. */
export function holdBack(...buttons) {
  for (const b of buttons) b.disabled = true;
  setTimeout(() => buttons.forEach((b) => (b.disabled = false)), 700);
}

let timer;
export function toast(text) {
  const node = document.getElementById('toast');
  node.textContent = text;
  // Reopening puts it above any panel opened since.
  if (node.classList.contains('is-shown')) node.hidePopover?.();
  node.showPopover?.();
  node.classList.add('is-shown');
  clearTimeout(timer);
  timer = setTimeout(() => {
    node.classList.remove('is-shown');
    node.hidePopover?.();
  }, 4500);
}

/** A panel over the game. Escape, the close button and close() all end it. */
export function openPanel(title, content, { className = '', onClose } = {}) {
  const dialog = el('dialog', `panel ${className}`);
  dialog.setAttribute('aria-label', title);
  dialog.append(el('h1', 'panel__title', title), ...[content].flat(), button('Close', () => dialog.close(), 'button button--wide'));
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  });
  document.querySelector('.app').append(dialog);
  dialog.showModal();
  return dialog;
}

export function icon(d) {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const path = document.createElementNS(NS, 'path');
  path.setAttribute('d', d);
  path.setAttribute('fill-rule', 'evenodd');
  svg.append(path);
  return svg;
}
