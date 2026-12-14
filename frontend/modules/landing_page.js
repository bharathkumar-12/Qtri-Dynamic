import { getApi } from './api.js';
import { CATEGORIES } from './catalog.js';
import { cityCard, sceneImage } from './components.js';
import { $, fill, h } from './dom.js';
import { searchCities } from './filters.js';
import { formatINR, pluralize } from './format.js';
import { CATEGORY_ICON, icon } from './icons.js';
import { mountLayout, root, setTitle } from './layout.js';
import { emptyState, renderFatal } from './ui.js';

const HERO_PICTURES = [
  { kind: 'Beaches', seed: 'goa-beach-01', variant: 0, caption: 'Waterside · Goa', tilt: 'a' },
  { kind: 'Hillside', seed: 'manali-hill-01', variant: 1, caption: 'Hillside · Manali', tilt: 'b', snow: true },
  { kind: 'Party', seed: 'jaipur-party-01', variant: 2, caption: 'After dark · Jaipur', tilt: 'c' },
];

function hero(stats) {
  const input = h('input', {
    id: 'city-search',
    class: 'search-input',
    type: 'search',
    name: 'q',
    autocomplete: 'off',
    spellcheck: 'false',
    placeholder: 'Try Goa, Himachal or backwaters',
  });
  const clear = h(
    'button',
    { type: 'button', class: 'search-clear', hidden: true, 'aria-label': 'Clear search' },
    icon('close', { size: 18 }),
  );
  const form = h(
    'form',
    { class: 'search', role: 'search', 'aria-label': 'Cities' },
    h('label', { class: 'sr-only', for: 'city-search' }, 'Search cities'),
    icon('search', { size: 20, class: 'search-icon' }),
    input,
    clear,
  );

  return h(
    'section',
    { class: 'hero' },
    h(
      'div',
      { class: 'container hero-grid' },
      h(
        'div',
        { class: 'hero-copy' },
        h('p', { class: 'eyebrow' }, 'Day adventures across India'),
        h('h1', { class: 'hero-title' }, 'Pick a city. Pick a day. ', h('em', {}, 'Go.')),
        h(
          'p',
          { class: 'lead' },
          'Ride through old quarters, climb to a sunrise viewpoint, watch the sun go down from a boat. Reserve in a minute, with free cancellation until 24 hours before.',
        ),
        form,
        h(
          'ul',
          { class: 'stats' },
          stats.map(([value, label]) => h('li', {}, h('strong', {}, value), h('span', {}, label))),
        ),
      ),
      h(
        'div',
        { class: 'hero-art', 'aria-hidden': 'true' },
        HERO_PICTURES.map((p) =>
          h(
            'figure',
            { class: `postcard postcard-${p.tilt}` },
            sceneImage({ kind: p.kind, seed: p.seed, variant: p.variant, snow: p.snow }, { alt: '', lazy: false }),
            h('figcaption', {}, p.caption),
          ),
        ),
      ),
    ),
  );
}

function moods(adventures) {
  return h(
    'section',
    { class: 'section', 'aria-labelledby': 'moods-title' },
    h(
      'div',
      { class: 'container' },
      h(
        'div',
        { class: 'section-head' },
        h('h2', { id: 'moods-title', class: 'section-title' }, 'Start with a mood'),
        h('p', { class: 'section-sub' }, 'Skip the city and browse by the kind of day you want.'),
      ),
      h(
        'ul',
        { class: 'moods' },
        CATEGORIES.map((c, i) => {
          const count = adventures.filter((a) => a.category === c.key).length;
          const sample = adventures.find((a) => a.category === c.key);
          return h(
            'li',
            {},
            h(
              'a',
              { class: 'mood', href: `${root()}pages/adventures/?category=${c.key}` },
              h(
                'div',
                { class: 'mood-media' },
                sceneImage(
                  { kind: c.key, seed: `mood-${c.key}`, variant: i % 3, snow: c.key === 'Hillside' },
                  { alt: '' },
                ),
              ),
              h(
                'div',
                { class: 'mood-body' },
                h('span', { class: 'mood-icon' }, icon(CATEGORY_ICON[c.key], { size: 20 })),
                h('h3', { class: 'mood-title' }, c.label),
                h('p', { class: 'mood-blurb' }, c.blurb),
                h('p', { class: 'mood-count' }, `${count} adventures`),
              ),
            ),
          );
        }),
      ),
    ),
  );
}

export async function init() {
  mountLayout({ page: 'home' });
  setTitle('');
  const app = $('#app');
  try {
    const api = getApi();
    const [cities, adventures] = await Promise.all([api.getCities(), api.getAdventures()]);
    const cheapest = Math.min(...adventures.map((a) => a.costPerHead));
    fill(
      app,
      hero([
        [String(cities.length), 'cities'],
        [String(adventures.length), 'adventures'],
        [formatINR(cheapest), 'and up'],
      ]),
      moods(adventures),
      h(
        'section',
        { class: 'section', 'aria-labelledby': 'cities-title' },
        h(
          'div',
          { class: 'container' },
          h(
            'div',
            { class: 'section-head' },
            h('h2', { id: 'cities-title', class: 'section-title' }, 'Cities'),
            h('p', { id: 'city-count', class: 'section-sub', role: 'status' }),
          ),
          h('div', { id: 'city-grid', class: 'grid grid-tiles' }),
        ),
      ),
    );
    wireSearch(cities);
  } catch (error) {
    renderFatal(app, error);
  }
}

function wireSearch(cities) {
  const input = $('#city-search');
  const clear = $('.search-clear');
  const grid = $('#city-grid');
  const count = $('#city-count');

  const render = () => {
    const query = input.value;
    clear.hidden = query === '';
    const matches = searchCities(cities, query);
    grid.replaceChildren();
    if (matches.length === 0) {
      grid.append(
        emptyState({
          iconName: 'search',
          title: `No city matches “${query.trim()}”`,
          body: 'Check the spelling, or try a region or a word like “beach” or “fort”.',
          actions: [h('button', { type: 'button', class: 'btn btn-primary', onClick: reset }, 'Show all cities')],
        }),
      );
    } else {
      grid.append(...matches.map(cityCard));
    }
    count.textContent = query.trim()
      ? `${pluralize(matches.length, 'city', 'cities')} match “${query.trim()}”`
      : `${cities.length} cities to explore`;
    const url = new URL(location.href);
    if (query.trim()) url.searchParams.set('q', query.trim());
    else url.searchParams.delete('q');
    history.replaceState(null, '', url);
  };

  function reset() {
    input.value = '';
    render();
    input.focus();
  }

  input.value = new URLSearchParams(location.search).get('q') ?? '';
  input.addEventListener('input', render);
  clear.addEventListener('click', reset);
  input.form.addEventListener('submit', (event) => {
    event.preventDefault();
    const [first, second] = searchCities(cities, input.value);
    if (first && !second && input.value.trim()) location.href = `${root()}pages/adventures/?city=${first.id}`;
  });
  render();
}
