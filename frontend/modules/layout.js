// The header, footer and page chrome shared by every page. Pages call
// mountLayout() once; everything else on the page is theirs.

import { getApi } from './api.js';
import { bookingPhase } from './booking.js';
import { $, fill, h } from './dom.js';
import { icon } from './icons.js';

export const root = () => document.body.dataset.root ?? './';

const MARK =
  '<svg class="brand-mark" width="30" height="30" viewBox="0 0 32 32" aria-hidden="true" focusable="false">' +
  '<circle cx="16" cy="16" r="15" fill="currentColor"/>' +
  '<path d="M16 6.5 19.2 16 16 25.5 12.8 16Z" fill="#fff7ea"/>' +
  '<path d="M16 6.5 19.2 16H12.8Z" fill="#f2b33d"/>' +
  '<circle cx="16" cy="16" r="1.7" fill="currentColor"/></svg>';

function brand() {
  const link = h('a', { class: 'brand', href: `${root()}index.html` }, h('span', { class: 'brand-name' }, 'QTrip'));
  const template = document.createElement('template');
  template.innerHTML = MARK;
  link.prepend(template.content.firstElementChild);
  return link;
}

const NAV = [
  { id: 'home', label: 'Explore', path: 'index.html' },
  { id: 'adventures', label: 'All adventures', path: 'pages/adventures/' },
  { id: 'trips', label: 'My trips', path: 'pages/adventures/reservations/' },
];

export function setTitle(text) {
  document.title = text ? `${text} · QTrip` : 'QTrip · Day adventures across India';
}

function buildHeader(page, store) {
  const badge = h('span', { class: 'badge', hidden: true });
  const toggle = h(
    'button',
    { class: 'nav-toggle', type: 'button', 'aria-expanded': 'false', 'aria-controls': 'site-nav' },
    icon('menu', { size: 22 }),
    h('span', { class: 'sr-only' }, 'Menu'),
  );
  const links = NAV.map((item) =>
    h(
      'li',
      {},
      h(
        'a',
        { class: 'nav-link', href: `${root()}${item.path}`, 'aria-current': item.id === page ? 'page' : null },
        item.label,
        item.id === 'trips' ? badge : null,
      ),
    ),
  );
  const nav = h('nav', { id: 'site-nav', class: 'nav', 'aria-label': 'Main' }, h('ul', { class: 'nav-list' }, links));

  const close = () => {
    nav.classList.remove('open');
    toggle.setAttribute('aria-expanded', 'false');
  };
  toggle.addEventListener('click', () => {
    const open = nav.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && nav.classList.contains('open')) {
      close();
      toggle.focus();
    }
  });

  const updateBadge = () => {
    const upcoming = store.bookings().filter((b) => bookingPhase(b) === 'upcoming').length;
    badge.hidden = upcoming === 0;
    badge.textContent = String(upcoming);
    badge.setAttribute('aria-label', `${upcoming} upcoming`);
  };
  updateBadge();
  store.subscribe(updateBadge);

  return h('div', { class: 'site-header' }, h('div', { class: 'container header-row' }, brand(), toggle, nav));
}

function buildFooter() {
  const link = (label, path) => h('li', {}, h('a', { href: `${root()}${path}` }, label));
  return h(
    'div',
    { class: 'site-footer' },
    h(
      'div',
      { class: 'container footer-grid' },
      h(
        'div',
        { class: 'footer-about' },
        brand(),
        h('p', {}, 'Day trips across India, planned in minutes. A portfolio project written in plain JavaScript.'),
      ),
      h(
        'nav',
        { 'aria-label': 'Footer' },
        h('h2', { class: 'footer-heading' }, 'Explore'),
        h(
          'ul',
          { class: 'footer-links' },
          link('Cities', 'index.html'),
          link('All adventures', 'pages/adventures/'),
          link('My trips', 'pages/adventures/reservations/'),
        ),
      ),
      h(
        'div',
        {},
        h('h2', { class: 'footer-heading' }, 'About this demo'),
        h(
          'p',
          { class: 'footer-note' },
          'Cities, adventures and prices are sample data, and the pictures are illustrations drawn in code. Bookings are saved in this browser only and no payment is taken.',
        ),
      ),
    ),
    h(
      'div',
      { class: 'container footer-base' },
      h(
        'a',
        { class: 'footer-source', href: 'https://github.com/bharathkumar-12/Qtri-Dynamic', rel: 'noopener' },
        icon('github', { size: 16 }),
        'Source on GitHub',
      ),
    ),
  );
}

export function mountLayout({ page }) {
  const store = getApi().store;
  const header = $('#site-header');
  const footer = $('#site-footer');
  if (header) fill(header, buildHeader(page, store));
  if (footer) fill(footer, buildFooter());

  if (!store.persistent && header) {
    header.after(
      h(
        'div',
        { class: 'notice', role: 'status' },
        h(
          'div',
          { class: 'container' },
          icon('alert', { size: 18 }),
          'Your browser is blocking storage, so bookings and saved items will be lost when you close this tab.',
        ),
      ),
    );
  }

  // Another tab changed our data: pick it up.
  window.addEventListener('storage', (event) => {
    if (event.key && event.key.startsWith('qtrip.')) store.refresh();
  });
}
