import { getApi } from './api.js';
import { CATEGORY_INFO } from './catalog.js';
import { adventureHref, adventureImage, categoryTag } from './components.js';
import { MAX_GUESTS, earliestDate, latestDate } from './booking.js';
import { $, fill, h } from './dom.js';
import {
  formatDateLong,
  formatDateShort,
  formatDuration,
  formatINR,
  formatTime,
  parseISODate,
  pluralize,
} from './format.js';
import { buildICS } from './ics.js';
import { icon } from './icons.js';
import { mountLayout, root, setTitle } from './layout.js';
import { downloadFile, emptyState, focusMain, renderFatal, toast } from './ui.js';

const DIFFICULTY = {
  Easy: 'Suitable for most people, including beginners.',
  Moderate: 'Some effort involved. Reasonable fitness helps.',
  Challenging: 'Demanding. Good fitness is needed, and acclimatisation where it applies.',
};

// ------------------------------------------------------------------ gallery

function gallery(adventure) {
  const total = 3;
  let index = 0;
  const main = adventureImage(adventure, 0, '', false);
  main.classList.add('gallery-img');
  const caption = h('p', { class: 'gallery-count', 'aria-live': 'polite' });
  const thumbs = Array.from({ length: total }, (_, i) => {
    const thumb = h(
      'button',
      { type: 'button', class: 'thumb', 'aria-label': `Show picture ${i + 1} of ${total}` },
      adventureImage(adventure, i, '', false),
    );
    thumb.addEventListener('click', () => show(i));
    return thumb;
  });
  const step = (delta) => show((index + delta + total) % total);
  const prev = h(
    'button',
    { type: 'button', class: 'gallery-nav gallery-prev', 'aria-label': 'Previous picture' },
    icon('arrow-left', { size: 22 }),
  );
  const next = h(
    'button',
    { type: 'button', class: 'gallery-nav gallery-next', 'aria-label': 'Next picture' },
    icon('arrow-right', { size: 22 }),
  );
  prev.addEventListener('click', () => step(-1));
  next.addEventListener('click', () => step(1));

  function show(i) {
    index = i;
    const fresh = adventureImage(adventure, i, `${adventure.name}, picture ${i + 1} of ${total}`, false);
    main.src = fresh.src;
    main.alt = fresh.alt;
    thumbs.forEach((t, n) => (n === i ? t.setAttribute('aria-current', 'true') : t.removeAttribute('aria-current')));
    caption.textContent = `Picture ${i + 1} of ${total}`;
  }
  show(0);

  return h(
    'div',
    { class: 'gallery', role: 'group', 'aria-label': 'Pictures' },
    h('div', { class: 'gallery-stage' }, main, prev, next),
    h('div', { class: 'thumbs' }, thumbs),
    caption,
  );
}

// ------------------------------------------------------------- the booking

function bookingCard(api, adventure) {
  const host = h('div', { class: 'booking' });
  renderForm();
  return host;

  function renderForm() {
    const info = { spots: null };
    const dateInput = h('input', {
      id: 'b-date',
      class: 'input',
      type: 'date',
      name: 'date',
      min: earliestDate(),
      max: latestDate(),
      required: true,
      'aria-describedby': 'date-status date-error',
    });
    const dateStatus = h('p', { id: 'date-status', class: 'hint', 'aria-live': 'polite' });
    const dateError = h('p', { id: 'date-error', class: 'error', hidden: true });
    const suggestions = h('div', { class: 'suggest', hidden: true });

    const guestsInput = h('input', {
      id: 'b-guests',
      class: 'input stepper-input',
      type: 'number',
      name: 'guests',
      min: '1',
      max: String(MAX_GUESTS),
      step: '1',
      value: '2',
      inputmode: 'numeric',
      'aria-describedby': 'guests-error',
    });
    const minus = h(
      'button',
      { type: 'button', class: 'stepper-btn', 'aria-label': 'Fewer guests' },
      icon('minus', { size: 18 }),
    );
    const plus = h(
      'button',
      { type: 'button', class: 'stepper-btn', 'aria-label': 'More guests' },
      icon('plus', { size: 18 }),
    );
    const guestsError = h('p', { id: 'guests-error', class: 'error', hidden: true });

    const nameInput = h('input', {
      id: 'b-name',
      class: 'input',
      type: 'text',
      name: 'name',
      autocomplete: 'name',
      maxlength: '60',
      required: true,
      'aria-describedby': 'name-hint name-error',
    });
    const nameError = h('p', { id: 'name-error', class: 'error', hidden: true });

    const formError = h('p', { class: 'form-error', role: 'alert', hidden: true });
    const summary = h('div', { class: 'summary' });
    const submit = h('button', { type: 'submit', class: 'btn btn-primary btn-block' }, 'Reserve');

    const fieldErrors = {
      date: [dateInput, dateError],
      guests: [guestsInput, guestsError],
      name: [nameInput, nameError],
    };
    const clearError = (key) => {
      const [input, error] = fieldErrors[key];
      input.removeAttribute('aria-invalid');
      error.hidden = true;
      error.textContent = '';
    };
    const setError = (key, message) => {
      const [input, error] = fieldErrors[key];
      input.setAttribute('aria-invalid', 'true');
      error.hidden = false;
      error.textContent = message;
    };

    const guests = () => {
      const n = Number(guestsInput.value);
      return Number.isInteger(n) ? n : 0;
    };
    const limit = () => (info.spots && info.spots > 0 ? Math.min(info.spots, MAX_GUESTS) : MAX_GUESTS);

    function paintSummary() {
      const n = guests();
      const date = dateInput.value;
      const valid = n >= 1;
      fill(
        summary,
        h(
          'dl',
          { class: 'summary-list' },
          h(
            'div',
            { class: 'summary-row' },
            h('dt', {}, `${formatINR(adventure.costPerHead)} × ${pluralize(Math.max(n, 0), 'guest')}`),
            h('dd', {}, valid ? formatINR(adventure.costPerHead * n) : '—'),
          ),
          h(
            'div',
            { class: 'summary-row summary-total' },
            h('dt', {}, 'Total'),
            h('dd', {}, valid ? formatINR(adventure.costPerHead * n) : '—'),
          ),
        ),
        date && parseISODate(date)
          ? h(
              'p',
              { class: 'summary-when' },
              icon('calendar', { size: 16 }),
              `${formatDateLong(date)} · ${formatTime(adventure.start)}`,
            )
          : null,
      );
      minus.disabled = n <= 1;
      plus.disabled = n >= limit();
    }

    async function paintAvailability() {
      const date = dateInput.value;
      suggestions.hidden = true;
      suggestions.replaceChildren();
      info.spots = null;
      dateStatus.className = 'hint';
      if (!date || !parseISODate(date)) {
        dateStatus.textContent = 'Choose a date to see availability.';
        paintSummary();
        return;
      }
      const { bookable, spots } = await api.getAvailability(adventure.id, date);
      if (!bookable) {
        dateStatus.textContent = `Pick a date between ${formatDateShort(earliestDate())} and ${formatDateShort(latestDate())}.`;
        dateStatus.className = 'hint hint-warn';
        paintSummary();
        return;
      }
      info.spots = spots;
      if (spots === 0) {
        dateStatus.textContent = `Fully booked on ${formatDateShort(date)}. Nearby dates with room:`;
        dateStatus.className = 'hint hint-warn';
        const next = await api.getNextAvailable(adventure.id, date, 3);
        fill(
          suggestions,
          ...next.map((n) => {
            const button = h(
              'button',
              { type: 'button', class: 'pill' },
              `${formatDateShort(n.date)} · ${n.spots} left`,
            );
            button.addEventListener('click', () => {
              dateInput.value = n.date;
              clearError('date');
              paintAvailability();
              guestsInput.focus();
            });
            return button;
          }),
        );
        suggestions.hidden = next.length === 0;
      } else {
        dateStatus.textContent =
          spots <= 3
            ? `Only ${spots} ${spots === 1 ? 'spot' : 'spots'} left on ${formatDateShort(date)}.`
            : `${spots} spots left on ${formatDateShort(date)}.`;
        dateStatus.className = spots <= 3 ? 'hint hint-warn' : 'hint hint-ok';
      }
      if (guests() > limit()) guestsInput.value = String(limit());
      paintSummary();
    }

    minus.addEventListener('click', () => {
      guestsInput.value = String(Math.max(1, guests() - 1));
      clearError('guests');
      paintSummary();
    });
    plus.addEventListener('click', () => {
      guestsInput.value = String(Math.min(limit(), guests() + 1));
      clearError('guests');
      paintSummary();
    });
    guestsInput.addEventListener('input', () => {
      clearError('guests');
      paintSummary();
    });
    guestsInput.addEventListener('change', () => {
      const n = guests();
      guestsInput.value = String(Math.min(limit(), Math.max(1, n || 1)));
      paintSummary();
    });
    dateInput.addEventListener('change', () => {
      clearError('date');
      paintAvailability();
    });
    nameInput.addEventListener('input', () => clearError('name'));

    const form = h(
      'form',
      { class: 'booking-form', novalidate: true },
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'label', for: 'b-date' }, 'Date'),
        dateInput,
        dateStatus,
        suggestions,
        dateError,
      ),
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'label', for: 'b-guests' }, 'Guests'),
        h('div', { class: 'stepper' }, minus, guestsInput, plus),
        guestsError,
      ),
      h(
        'div',
        { class: 'field' },
        h('label', { class: 'label', for: 'b-name' }, 'Name for the booking'),
        nameInput,
        h('p', { id: 'name-hint', class: 'hint' }, 'As you’d like the guide to call you.'),
        nameError,
      ),
      summary,
      formError,
      submit,
      h(
        'p',
        { class: 'fineprint' },
        'Free cancellation until 24 hours before the start. Demo: no payment is taken, and your booking is saved in this browser only.',
      ),
    );

    form.addEventListener('submit', async (event) => {
      event.preventDefault();
      Object.keys(fieldErrors).forEach(clearError);
      formError.hidden = true;
      submit.disabled = true;
      try {
        const result = await api.createBooking({
          adventureId: adventure.id,
          name: nameInput.value,
          date: dateInput.value,
          guests: guests(),
        });
        if (!result.ok) {
          let first = null;
          for (const key of ['date', 'guests', 'name']) {
            if (result.errors[key]) {
              setError(key, result.errors[key]);
              first ??= fieldErrors[key][0];
            }
          }
          if (result.errors.form) {
            formError.textContent = result.errors.form;
            formError.hidden = false;
          }
          first?.focus();
          if (result.errors.date || result.errors.guests) paintAvailability();
          return;
        }
        renderConfirmation(result.booking);
      } catch (error) {
        console.error(error);
        formError.textContent = 'We couldn’t save that booking. Please try again.';
        formError.hidden = false;
      } finally {
        submit.disabled = false;
      }
    });

    fill(
      host,
      h(
        'p',
        { class: 'booking-price' },
        h('strong', {}, formatINR(adventure.costPerHead)),
        h('span', {}, ' per person'),
      ),
      form,
    );

    // Start on the first date with room, so the form is ready to go.
    api.getNextAvailable(adventure.id, earliestDate(), 1).then(([first]) => {
      if (first) dateInput.value = first.date;
      paintAvailability();
    });
    paintSummary();
  }

  function renderConfirmation(booking) {
    const heading = h('h2', { class: 'confirm-title', tabindex: '-1' }, 'You’re booked');
    const ics = h(
      'button',
      { type: 'button', class: 'btn btn-ghost btn-block' },
      icon('download', { size: 18 }),
      'Add to calendar',
    );
    ics.addEventListener('click', () => {
      downloadFile(`${booking.id}.ics`, buildICS(booking, adventure), 'text/calendar');
      toast('Calendar file downloaded.', { tone: 'success', duration: 2500 });
    });
    const again = h('button', { type: 'button', class: 'btn btn-quiet btn-block' }, 'Book another date');
    again.addEventListener('click', () => {
      renderForm();
      $('#b-date')?.focus();
    });
    fill(
      host,
      h(
        'div',
        { class: 'confirm' },
        h('div', { class: 'confirm-icon' }, icon('check', { size: 28 })),
        heading,
        h('p', { class: 'confirm-ref' }, 'Reference ', h('strong', {}, booking.id)),
        h(
          'dl',
          { class: 'summary' },
          h('div', { class: 'summary-row' }, h('dt', {}, 'Adventure'), h('dd', {}, booking.adventureName)),
          h(
            'div',
            { class: 'summary-row' },
            h('dt', {}, 'When'),
            h('dd', {}, `${formatDateLong(booking.date)}, ${formatTime(booking.start)}`),
          ),
          h(
            'div',
            { class: 'summary-row' },
            h('dt', {}, 'Guests'),
            h('dd', {}, `${booking.guests} under ${booking.name}`),
          ),
          h('div', { class: 'summary-row summary-total' }, h('dt', {}, 'Total'), h('dd', {}, formatINR(booking.total))),
        ),
        h(
          'a',
          { class: 'btn btn-primary btn-block', href: `${root()}pages/adventures/reservations/` },
          'View my trips',
          icon('arrow-right', { size: 18 }),
        ),
        ics,
        again,
      ),
    );
    heading.focus();
  }
}

// -------------------------------------------------------------------- page

function notFound() {
  return h(
    'div',
    { class: 'container section' },
    emptyState({
      iconName: 'compass',
      heading: 'h1',
      title: 'We couldn’t find that adventure',
      body: 'The link may be out of date. Browse the full list instead.',
      actions: [h('a', { class: 'btn btn-primary', href: `${root()}pages/adventures/` }, 'See all adventures')],
    }),
  );
}

function listBlock(title, items) {
  return h(
    'section',
    { class: 'block' },
    h('h2', { class: 'block-title' }, title),
    h(
      'ul',
      { class: 'check-list' },
      items.map((t) => h('li', {}, icon('check', { size: 18 }), t)),
    ),
  );
}

export async function init() {
  mountLayout({ page: 'adventures' });
  const app = $('#app');
  try {
    const api = getApi();
    const id = new URLSearchParams(location.search).get('adventure');
    const adventure = id ? await api.getAdventure(id) : null;
    if (!adventure) {
      setTitle('Adventure not found');
      fill(app, notFound());
      return;
    }
    setTitle(adventure.name);
    const info = CATEGORY_INFO[adventure.category];

    const saveButton = h('button', { type: 'button', class: 'btn btn-quiet', 'aria-pressed': 'false' });
    const paintSave = (saved) => {
      saveButton.setAttribute('aria-pressed', String(saved));
      fill(saveButton, icon('heart', { size: 18 }), saved ? 'Saved' : 'Save for later');
    };
    paintSave(api.store.isSaved(adventure.id));
    saveButton.addEventListener('click', async () => {
      const saved = await api.toggleSaved(adventure.id);
      paintSave(saved);
      toast(saved ? `Saved ${adventure.name}.` : `Removed ${adventure.name} from saved.`, {
        tone: 'success',
        duration: 2500,
      });
    });

    const fact = (iconName, label, value) =>
      h('div', { class: 'fact' }, icon(iconName, { size: 20 }), h('dt', {}, label), h('dd', {}, value));

    const aside = h('aside', { class: 'detail-side', 'aria-label': 'Reserve' }, bookingCard(api, adventure));
    const reserveBar = h(
      'div',
      { class: 'reserve-bar', hidden: true },
      h('p', {}, 'From', h('strong', {}, `${formatINR(adventure.costPerHead)} per person`)),
      h(
        'button',
        {
          type: 'button',
          class: 'btn btn-primary',
          onClick: () => {
            aside.scrollIntoView({ block: 'start' });
            $('#b-date')?.focus({ preventScroll: true });
          },
        },
        'Choose a date',
      ),
    );

    fill(
      app,
      h(
        'div',
        { class: 'container detail' },
        h(
          'nav',
          { class: 'breadcrumb', 'aria-label': 'Breadcrumb' },
          h('a', { href: `${root()}index.html` }, 'Home'),
          h('span', { 'aria-hidden': 'true' }, '/'),
          h('a', { href: `${root()}pages/adventures/?city=${adventure.city}` }, adventure.cityName),
          h('span', { 'aria-hidden': 'true' }, '/'),
          h('span', { 'aria-current': 'page' }, adventure.name),
        ),
        h(
          'div',
          { class: 'detail-grid' },
          h(
            'div',
            { class: 'detail-main' },
            gallery(adventure),
            h(
              'header',
              { class: 'detail-head' },
              h(
                'div',
                { class: 'detail-tags' },
                categoryTag(adventure.category),
                h('span', { class: 'detail-city' }, icon('pin', { size: 15 }), `${adventure.cityName}`),
              ),
              h('h1', { class: 'detail-title' }, adventure.name),
              h('p', { class: 'lead' }, adventure.subtitle),
              saveButton,
            ),
            h(
              'dl',
              { class: 'facts' },
              fact('clock', 'Duration', formatDuration(adventure.duration)),
              fact('calendar', 'Starts', formatTime(adventure.start)),
              fact('users', 'Group size', `Up to ${adventure.maxGroup}`),
              fact('mountain', 'Difficulty', adventure.difficulty),
            ),
            h(
              'section',
              { class: 'block' },
              h('h2', { class: 'block-title' }, 'About this adventure'),
              h('p', { class: 'prose' }, adventure.about),
              h('p', { class: 'prose prose-muted' }, DIFFICULTY[adventure.difficulty]),
            ),
            listBlock('Highlights', adventure.highlights),
            h(
              'div',
              { class: 'two-col' },
              listBlock('What’s included', [...info.includes, `Small group, up to ${adventure.maxGroup}`]),
              listBlock('What to bring', info.bring),
            ),
            h(
              'section',
              { class: 'block' },
              h('h2', { class: 'block-title' }, 'Good to know'),
              h(
                'ul',
                { class: 'know-list' },
                h(
                  'li',
                  {},
                  icon('pin', { size: 18 }),
                  h('div', {}, h('strong', {}, 'Meeting point'), h('span', {}, adventure.meeting)),
                ),
                h(
                  'li',
                  {},
                  icon('info', { size: 18 }),
                  h(
                    'div',
                    {},
                    h('strong', {}, 'Cancellation'),
                    h('span', {}, 'Free until 24 hours before the start. After that, the booking can’t be cancelled.'),
                  ),
                ),
              ),
            ),
          ),
          aside,
        ),
        reserveBar,
      ),
    );
    watchBookingCard(aside, reserveBar);
  } catch (error) {
    renderFatal(app, error);
  }
}

/** On narrow screens the booking card sits below the fold, so a bar offers a way back to it. */
function watchBookingCard(card, bar) {
  if (!('IntersectionObserver' in window)) return;
  new IntersectionObserver(([entry]) => {
    bar.hidden = entry.isIntersecting;
  }).observe(card);
}
