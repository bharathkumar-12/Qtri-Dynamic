import { getApi } from './api.js';
import { adventureCard, adventureHref, adventureImage } from './components.js';
import { bookingPhase, canCancel } from './booking.js';
import { $, fill, h } from './dom.js';
import { formatDateLong, formatINR, formatTime, pluralize } from './format.js';
import { buildICS } from './ics.js';
import { icon } from './icons.js';
import { mountLayout, root, setTitle } from './layout.js';
import { confirmDialog, downloadFile, emptyState, renderFatal, toast } from './ui.js';

const TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: 'past', label: 'Past and cancelled' },
  { id: 'saved', label: 'Saved' },
];

const STATUS = {
  upcoming: { label: 'Confirmed', tone: 'ok' },
  past: { label: 'Completed', tone: 'muted' },
  cancelled: { label: 'Cancelled', tone: 'danger' },
};

export async function init() {
  mountLayout({ page: 'trips' });
  setTitle('My trips');
  const app = $('#app');
  try {
    const api = getApi();
    const adventures = new Map((await api.getAdventures()).map((a) => [a.id, a]));
    let tab = new URLSearchParams(location.search).get('tab');
    if (!TABS.some((t) => t.id === tab)) tab = 'upcoming';

    const tablist = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'My trips' });
    const panel = h('div', { class: 'tab-panel', role: 'tabpanel', tabindex: '0' });
    const footer = h('div', { class: 'trips-footer' });

    fill(
      app,
      h(
        'section',
        { class: 'page-head' },
        h(
          'div',
          { class: 'container' },
          h('h1', { class: 'page-title' }, 'My trips'),
          h('p', { class: 'lead' }, 'Everything you’ve booked or saved, in one place.'),
        ),
      ),
      h('section', { class: 'section section-tight' }, h('div', { class: 'container' }, tablist, panel, footer)),
    );

    const data = async () => {
      const bookings = await api.listBookings();
      const now = new Date();
      const upcoming = bookings
        .filter((b) => bookingPhase(b, now) === 'upcoming')
        .sort((a, b) => `${a.date}${a.start}`.localeCompare(`${b.date}${b.start}`));
      const past = bookings
        .filter((b) => bookingPhase(b, now) !== 'upcoming')
        .sort((a, b) => b.date.localeCompare(a.date));
      const saved = await api.listSaved();
      return { bookings, upcoming, past, saved, now };
    };

    async function selectTab(id, { focus = false } = {}) {
      tab = id;
      const url = new URL(location.href);
      if (id === 'upcoming') url.searchParams.delete('tab');
      else url.searchParams.set('tab', id);
      history.replaceState(null, '', url);
      await render();
      if (focus) $(`#tab-${id}`)?.focus();
    }

    function tripCard(booking, now) {
      const adventure = adventures.get(booking.adventureId);
      const phase = bookingPhase(booking, now);
      const status = STATUS[phase];
      const actions = [];
      if (adventure && phase !== 'cancelled') {
        const ics = h(
          'button',
          { type: 'button', class: 'btn btn-ghost btn-sm' },
          icon('download', { size: 16 }),
          'Add to calendar',
        );
        ics.addEventListener('click', () => {
          downloadFile(`${booking.id}.ics`, buildICS(booking, adventure), 'text/calendar');
          toast('Calendar file downloaded.', { tone: 'success', duration: 2500 });
        });
        if (phase === 'upcoming') actions.push(ics);
      }
      if (adventure)
        actions.push(
          h(
            'a',
            { class: 'btn btn-quiet btn-sm', href: adventureHref(booking.adventureId) },
            phase === 'upcoming' ? 'View adventure' : 'Book again',
          ),
        );
      if (phase === 'upcoming') {
        if (canCancel(booking, now)) {
          const cancel = h(
            'button',
            { type: 'button', class: 'btn btn-quiet btn-danger-text btn-sm' },
            'Cancel booking',
          );
          cancel.addEventListener('click', async () => {
            const ok = await confirmDialog({
              title: 'Cancel this booking?',
              body: `${booking.adventureName} on ${formatDateLong(booking.date)} for ${pluralize(booking.guests, 'guest')}. This is free, and you can book again later if there’s room.`,
              confirmLabel: 'Cancel booking',
              cancelLabel: 'Keep it',
            });
            if (!ok) return;
            const result = await api.cancelBooking(booking.id);
            toast(result.ok ? 'Booking cancelled.' : result.error, { tone: result.ok ? 'success' : 'error' });
          });
          actions.push(cancel);
        } else {
          actions.push(h('span', { class: 'trip-note' }, 'Free cancellation has ended'));
        }
      }

      return h(
        'article',
        { class: `trip ${phase === 'cancelled' ? 'trip-cancelled' : ''}` },
        h('div', { class: 'trip-media' }, adventure ? adventureImage(adventure, 0, '') : null),
        h(
          'div',
          { class: 'trip-body' },
          h(
            'div',
            { class: 'trip-top' },
            h(
              'h2',
              { class: 'trip-title' },
              adventure
                ? h('a', { href: adventureHref(booking.adventureId) }, booking.adventureName)
                : booking.adventureName,
            ),
            h('span', { class: `status status-${status.tone}` }, status.label),
          ),
          h('p', { class: 'trip-city' }, icon('pin', { size: 14 }), adventure?.cityName ?? ''),
          h(
            'dl',
            { class: 'trip-facts' },
            h(
              'div',
              {},
              h('dt', {}, 'When'),
              h(
                'dd',
                {},
                `${formatDateLong(booking.date)}, `,
                h('span', { class: 'nowrap' }, formatTime(booking.start)),
              ),
            ),
            h('div', {}, h('dt', {}, 'Guests'), h('dd', {}, `${booking.guests} under ${booking.name}`)),
            h('div', {}, h('dt', {}, 'Total'), h('dd', {}, formatINR(booking.total))),
            h('div', {}, h('dt', {}, 'Reference'), h('dd', { class: 'ref' }, booking.id)),
          ),
          actions.length ? h('div', { class: 'trip-actions' }, actions) : null,
        ),
      );
    }

    async function render() {
      const { bookings, upcoming, past, saved, now } = await data();
      const counts = { upcoming: upcoming.length, past: past.length, saved: saved.length };
      const focusedTab = tablist.contains(document.activeElement) ? document.activeElement.id : null;

      fill(
        tablist,
        ...TABS.map((t) => {
          const selected = t.id === tab;
          const button = h(
            'button',
            {
              type: 'button',
              role: 'tab',
              id: `tab-${t.id}`,
              class: 'tab',
              'aria-selected': String(selected),
              'aria-controls': 'tab-panel',
              tabindex: selected ? '0' : '-1',
            },
            t.label,
            h('span', { class: 'tab-count' }, String(counts[t.id])),
          );
          button.addEventListener('click', () => selectTab(t.id));
          button.addEventListener('keydown', (event) => {
            const index = TABS.findIndex((x) => x.id === t.id);
            const move = { ArrowRight: 1, ArrowLeft: -1 }[event.key];
            if (move) {
              event.preventDefault();
              selectTab(TABS[(index + move + TABS.length) % TABS.length].id, { focus: true });
            } else if (event.key === 'Home' || event.key === 'End') {
              event.preventDefault();
              selectTab(TABS[event.key === 'Home' ? 0 : TABS.length - 1].id, { focus: true });
            }
          });
          return button;
        }),
      );
      if (focusedTab) document.getElementById(focusedTab)?.focus();
      panel.id = 'tab-panel';
      panel.setAttribute('aria-labelledby', `tab-${tab}`);

      const browse = h(
        'a',
        { class: 'btn btn-primary', href: `${root()}pages/adventures/` },
        'Browse adventures',
        icon('arrow-right', { size: 18 }),
      );
      if (tab === 'upcoming') {
        fill(
          panel,
          upcoming.length
            ? h(
                'div',
                { class: 'trip-list' },
                upcoming.map((b) => tripCard(b, now)),
              )
            : emptyState({
                iconName: 'suitcase',
                title: 'No trips planned yet',
                body: 'When you book an adventure it will show up here, with a calendar file you can add to your phone.',
                actions: [browse],
              }),
        );
      } else if (tab === 'past') {
        fill(
          panel,
          past.length
            ? h(
                'div',
                { class: 'trip-list' },
                past.map((b) => tripCard(b, now)),
              )
            : emptyState({
                iconName: 'calendar',
                title: 'Nothing here yet',
                body: 'Finished and cancelled trips are kept here so you can find them again.',
              }),
        );
      } else {
        fill(
          panel,
          saved.length
            ? h(
                'div',
                { class: 'grid grid-cards' },
                saved.map((a) => adventureCard(a, api, { onSaveChange: () => {}, heading: 'h2' })),
              )
            : emptyState({
                iconName: 'heart',
                title: 'Nothing saved yet',
                body: 'Tap the heart on any adventure to keep it here for later.',
                actions: [browse],
              }),
        );
      }

      footer.replaceChildren();
      if (bookings.length) {
        const wipe = h(
          'button',
          { type: 'button', class: 'btn btn-quiet btn-danger-text btn-sm' },
          icon('trash', { size: 16 }),
          'Remove all trips from this browser',
        );
        wipe.addEventListener('click', async () => {
          const ok = await confirmDialog({
            title: 'Remove all trips?',
            body: 'This deletes every booking saved in this browser, including past and cancelled ones. It can’t be undone.',
            confirmLabel: 'Remove all',
            cancelLabel: 'Keep them',
          });
          if (!ok) return;
          await api.clearBookings();
          toast('All trips removed.', { tone: 'success' });
        });
        footer.append(h('p', { class: 'hint' }, 'Trips live only in this browser.'), wipe);
      }
    }

    api.store.subscribe(render);
    await render();
  } catch (error) {
    renderFatal(app, error);
  }
}
