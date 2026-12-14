// Small shared pieces: toasts, empty states, the confirm dialog and file download.

import { $, fill, h } from './dom.js';
import { icon } from './icons.js';

let toastHost;

/** A short message that is announced to screen readers and fades after a few seconds. */
export function toast(message, { tone = 'info', duration = 4500 } = {}) {
  if (!toastHost) {
    toastHost = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' });
    document.body.append(toastHost);
  }
  const iconName = tone === 'error' ? 'alert' : tone === 'success' ? 'check' : 'info';
  const item = h('div', { class: `toast toast-${tone}` }, icon(iconName, { size: 18 }), h('span', {}, message));
  toastHost.append(item);
  const remove = () => item.remove();
  setTimeout(remove, duration);
  return remove;
}

export function emptyState({ iconName = 'compass', title, body, actions = [], heading = 'h2' }) {
  return h(
    'div',
    { class: 'empty' },
    h('div', { class: 'empty-icon' }, icon(iconName, { size: 28 })),
    h(heading, { class: 'empty-title' }, title),
    body ? h('p', { class: 'empty-body' }, body) : null,
    actions.length ? h('div', { class: 'empty-actions' }, actions) : null,
  );
}

/**
 * Asks for confirmation in a native modal <dialog>, which traps focus, closes on
 * Escape and hands focus back to whatever opened it.
 * @returns {Promise<boolean>}
 */
export function confirmDialog({ title, body, confirmLabel = 'Confirm', cancelLabel = 'Keep it', tone = 'danger' }) {
  return new Promise((resolve) => {
    let result = false;
    const titleId = `dlg-${Math.random().toString(36).slice(2, 8)}`;
    const dialog = h(
      'dialog',
      { class: 'dialog', 'aria-labelledby': titleId },
      h(
        'form',
        { method: 'dialog', class: 'dialog-body' },
        h('h2', { id: titleId, class: 'dialog-title' }, title),
        h('p', { class: 'dialog-text' }, body),
        h(
          'div',
          { class: 'dialog-actions' },
          h('button', { type: 'submit', value: 'cancel', class: 'btn btn-quiet', autofocus: true }, cancelLabel),
          h(
            'button',
            { type: 'submit', value: 'confirm', class: `btn ${tone === 'danger' ? 'btn-danger' : 'btn-primary'}` },
            confirmLabel,
          ),
        ),
      ),
    );
    dialog.addEventListener('click', (event) => {
      if (event.target === dialog) dialog.close('cancel'); // click on the backdrop
    });
    dialog.addEventListener('close', () => {
      result = dialog.returnValue === 'confirm';
      dialog.remove();
      resolve(result);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

export function downloadFile(filename, text, mime) {
  const blob = new Blob([text], { type: mime });
  const link = h('a', { href: URL.createObjectURL(blob), download: filename });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(link.href), 1000);
}

/** Moves focus to the main region after a view changes, so screen reader users aren't left behind. */
export function focusMain() {
  const main = $('#main');
  if (main) main.focus({ preventScroll: true });
}

/** Last-resort view when a page fails to start, with a way to try again. */
export function renderFatal(container, error) {
  console.error(error);
  fill(
    container,
    emptyState({
      iconName: 'alert',
      title: 'Something went wrong',
      body: 'This page couldn’t load. Reloading usually fixes it.',
      actions: [
        h('button', { type: 'button', class: 'btn btn-primary', onClick: () => location.reload() }, 'Reload the page'),
      ],
    }),
  );
}
