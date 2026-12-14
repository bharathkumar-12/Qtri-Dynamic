import { getApi } from './api.js';
import { CATEGORIES } from './catalog.js';
import { adventureCard } from './components.js';
import { $, fill, h } from './dom.js';
import {
  DURATION_OPTIONS,
  SORT_OPTIONS,
  filterAdventures,
  isFiltered,
  parseFilters,
  sortAdventures,
  toSearch,
} from './filters.js';
import { pluralize } from './format.js';
import { CATEGORY_ICON, icon } from './icons.js';
import { mountLayout, root, setTitle } from './layout.js';
import { emptyState, renderFatal } from './ui.js';

/** A labelled <select>. Returns the control and the wrapper separately. */
function selectField(id, label, options) {
  const control = h(
    'select',
    { id, class: 'select' },
    options.map((o) => h('option', { value: o.value }, o.label)),
  );
  return { control, field: h('div', { class: 'field' }, h('label', { for: id, class: 'label' }, label), control) };
}

export async function init() {
  mountLayout({ page: 'adventures' });
  const app = $('#app');
  try {
    const api = getApi();
    const [cities, all] = await Promise.all([api.getCities(), api.getAdventures()]);
    const cityIds = cities.map((c) => c.id);
    const cityById = new Map(cities.map((c) => [c.id, c]));
    const requestedCity = new URLSearchParams(location.search).get('city');
    let filters = parseFilters(location.search, cityIds);

    // ---- static pieces, built once so focus is never lost while filtering
    const title = h('h1', { class: 'page-title' });
    const sub = h('p', { class: 'lead' });
    const crumbs = h('nav', { class: 'breadcrumb', 'aria-label': 'Breadcrumb' });
    const unknown =
      requestedCity && !cityIds.includes(requestedCity)
        ? h(
            'p',
            { class: 'inline-notice', role: 'status' },
            icon('info', { size: 18 }),
            `We don’t have a city called “${requestedCity}”, so here is everything.`,
          )
        : null;

    const city = selectField('city-select', 'City', [
      { value: '', label: 'All cities' },
      ...cities.map((c) => ({ value: c.id, label: c.city })),
    ]);
    const length = selectField('duration-select', 'Length', DURATION_OPTIONS);
    const sort = selectField('sort-select', 'Sort by', SORT_OPTIONS);
    city.control.addEventListener('change', () => update({ city: city.control.value }));
    length.control.addEventListener('change', () => update({ duration: length.control.value }));
    sort.control.addEventListener('change', () => update({ sort: sort.control.value }));

    const chipButtons = CATEGORIES.map((c) => {
      const button = h(
        'button',
        { type: 'button', class: 'chip', 'aria-pressed': 'false' },
        icon(CATEGORY_ICON[c.key], { size: 17 }),
        c.label,
      );
      button.addEventListener('click', () => {
        const on = filters.categories.includes(c.key);
        update({ categories: on ? filters.categories.filter((k) => k !== c.key) : [...filters.categories, c.key] });
      });
      return [c.key, button];
    });
    const clearButton = h(
      'button',
      { type: 'button', class: 'btn btn-ghost btn-sm', hidden: true },
      icon('close', { size: 16 }),
      'Clear filters',
    );
    clearButton.addEventListener('click', () => {
      update({ categories: [], duration: '' });
      city.control.focus();
    });

    const filterBar = h(
      'form',
      { class: 'filters', 'aria-label': 'Filter adventures' },
      h('div', { class: 'filter-selects' }, city.field, length.field, sort.field),
      h(
        'fieldset',
        { class: 'chips' },
        h('legend', { class: 'label' }, 'Type'),
        h(
          'div',
          { class: 'chip-row' },
          chipButtons.map(([, b]) => b),
        ),
      ),
    );
    filterBar.addEventListener('submit', (e) => e.preventDefault());

    const count = h('p', { id: 'result-count', class: 'result-count', role: 'status' });
    const results = h('div', { id: 'results', class: 'grid grid-cards' });

    fill(
      app,
      h('section', { class: 'page-head' }, h('div', { class: 'container' }, crumbs, title, sub, unknown)),
      h(
        'section',
        { class: 'section section-tight' },
        h('div', { class: 'container' }, filterBar, h('div', { class: 'result-bar' }, count, clearButton), results),
      ),
    );

    function update(patch) {
      filters = { ...filters, ...patch };
      history.replaceState(null, '', `${location.pathname}${toSearch(filters)}`);
      render();
    }

    function render() {
      const current = cityById.get(filters.city);

      // controls mirror the filters (also after back/forward)
      city.control.value = filters.city;
      length.control.value = filters.duration;
      sort.control.value = filters.sort;
      for (const [key, button] of chipButtons)
        button.setAttribute('aria-pressed', String(filters.categories.includes(key)));
      clearButton.hidden = !isFiltered(filters);

      title.textContent = current ? current.city : 'All adventures';
      sub.textContent = current
        ? current.tagline
        : 'Every day trip in one list. Narrow it down by city, type or length.';
      setTitle(current ? `${current.city} adventures` : 'All adventures');
      fill(
        crumbs,
        h('a', { href: `${root()}index.html` }, 'Home'),
        h('span', { 'aria-hidden': 'true' }, '/'),
        current ? h('a', { href: `${root()}pages/adventures/` }, 'Adventures') : null,
        current ? h('span', { 'aria-hidden': 'true' }, '/') : null,
        h('span', { 'aria-current': 'page' }, current ? current.city : 'Adventures'),
      );

      const inCity = filters.city ? all.filter((a) => a.city === filters.city) : all;
      const shown = sortAdventures(filterAdventures(all, filters), filters.sort);
      const where = current ? ` in ${current.city}` : '';
      count.textContent = isFiltered(filters)
        ? `${shown.length} of ${pluralize(inCity.length, 'adventure')}${where} match`
        : `${pluralize(shown.length, 'adventure')}${where}`;

      results.replaceChildren();
      if (shown.length === 0) {
        results.append(
          emptyState({
            iconName: 'compass',
            title: 'Nothing matches those filters',
            body: current
              ? `Try a different type or length, or look beyond ${current.city}.`
              : 'Try a different type or length.',
            actions: [
              h(
                'button',
                { type: 'button', class: 'btn btn-primary', onClick: () => update({ categories: [], duration: '' }) },
                'Clear filters',
              ),
            ],
          }),
        );
      } else {
        results.append(...shown.map((a) => adventureCard(a, api, { heading: 'h2' })));
      }
    }

    window.addEventListener('popstate', () => {
      filters = parseFilters(location.search, cityIds);
      render();
    });
    render();
  } catch (error) {
    renderFatal(app, error);
  }
}
