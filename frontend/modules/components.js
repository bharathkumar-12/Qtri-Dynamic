// Pieces used on more than one page: city tiles, adventure cards, the save button.

import { CATEGORIES, CITIES } from './catalog.js';
import { h } from './dom.js';
import { formatDuration, formatINR, formatTime, pluralize } from './format.js';
import { CATEGORY_ICON, icon } from './icons.js';
import { root } from './layout.js';
import { adventureScene, cityScene, sceneURI } from './scenes.js';
import { toast } from './ui.js';

const cityById = new Map(CITIES.map((c) => [c.id, c]));
const categoryByKey = new Map(CATEGORIES.map((c) => [c.key, c]));

export const categoryLabel = (key) => categoryByKey.get(key)?.label ?? key;
export const adventureHref = (id) => `${root()}pages/adventures/detail/?adventure=${encodeURIComponent(id)}`;
export const cityHref = (id) => `${root()}pages/adventures/?city=${encodeURIComponent(id)}`;

export function sceneImage(options, { alt = '', width = 800, height = 520, lazy = true } = {}) {
  return h('img', { src: sceneURI(options), alt, width, height, loading: lazy ? 'lazy' : null, decoding: 'async' });
}

export function adventureImage(adventure, variant = 0, alt = '', lazy = true) {
  return sceneImage(adventureScene(adventure, cityById.get(adventure.city), variant), { alt, lazy });
}

export function categoryTag(category) {
  return h('span', { class: 'tag' }, icon(CATEGORY_ICON[category] ?? 'compass', { size: 15 }), categoryLabel(category));
}

/** The heart button. It owns its own state and reports changes through onChange. */
export function saveButton(api, adventure, { onChange } = {}) {
  const button = h('button', { type: 'button', class: 'save', 'aria-pressed': 'false' }, icon('heart', { size: 20 }));
  const paint = (saved) => {
    button.setAttribute('aria-pressed', String(saved));
    button.setAttribute('aria-label', `${saved ? 'Remove from saved' : 'Save'}: ${adventure.name}`);
  };
  paint(api.store.isSaved(adventure.id));
  button.addEventListener('click', async (event) => {
    event.preventDefault();
    const saved = await api.toggleSaved(adventure.id);
    paint(saved);
    toast(saved ? `Saved ${adventure.name}.` : `Removed ${adventure.name} from saved.`, {
      tone: 'success',
      duration: 2500,
    });
    onChange?.(saved);
  });
  return button;
}

export function cityCard(city) {
  return h(
    'a',
    { class: 'tile', href: cityHref(city.id) },
    h('div', { class: 'tile-media' }, sceneImage(cityScene(city), { alt: '' })),
    h(
      'div',
      { class: 'tile-body' },
      h('h3', { class: 'tile-title' }, city.city),
      h('p', { class: 'tile-tagline' }, city.tagline),
      h('p', { class: 'tile-meta' }, `${pluralize(city.count, 'adventure')} · from ${formatINR(city.fromPrice)}`),
    ),
    h('span', { class: 'tile-arrow', 'aria-hidden': 'true' }, icon('arrow-right', { size: 20 })),
  );
}

export function adventureCard(adventure, api, { onSaveChange, heading = 'h3' } = {}) {
  return h(
    'article',
    { class: 'card' },
    h(
      'div',
      { class: 'card-media' },
      adventureImage(adventure, 0),
      categoryTag(adventure.category),
      saveButton(api, adventure, { onChange: onSaveChange }),
    ),
    h(
      'div',
      { class: 'card-body' },
      h('p', { class: 'card-city' }, icon('pin', { size: 14 }), adventure.cityName),
      h(
        heading,
        { class: 'card-title' },
        h('a', { class: 'card-link', href: adventureHref(adventure.id) }, adventure.name),
      ),
      h(
        'ul',
        { class: 'meta' },
        h('li', {}, icon('clock', { size: 15 }), formatDuration(adventure.duration)),
        h('li', {}, adventure.difficulty),
        h('li', {}, `Starts ${formatTime(adventure.start)}`),
      ),
      h('p', { class: 'card-price' }, h('strong', {}, formatINR(adventure.costPerHead)), h('span', {}, ' per person')),
    ),
  );
}
