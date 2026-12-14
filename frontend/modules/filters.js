// Listing filters, sorting and URL state. The URL is the source of truth, so a
// filtered view can be bookmarked or shared. Changes use replaceState so they
// do not flood the back stack.

import { CATEGORIES } from './catalog.js';
import { normalise } from './format.js';

export const DURATION_OPTIONS = [
  { value: '', label: 'Any length' },
  { value: '_2', label: 'Up to 2 hours' },
  { value: '3_4', label: '3 to 4 hours' },
  { value: '5_', label: '5 hours or more' },
];

export const SORT_OPTIONS = [
  { value: 'recommended', label: 'Recommended' },
  { value: 'price-asc', label: 'Price: low to high' },
  { value: 'price-desc', label: 'Price: high to low' },
  { value: 'duration-asc', label: 'Shortest first' },
  { value: 'duration-desc', label: 'Longest first' },
];

export const DEFAULT_FILTERS = Object.freeze({ city: '', categories: [], duration: '', sort: 'recommended' });

/** "3_4" -> { min: 3, max: 4 }; "_2" -> { min: 0, max: 2 }; "" or junk -> null. */
export function parseDuration(value) {
  const m = /^(\d*)_(\d*)$/.exec(value ?? '');
  if (!m || (m[1] === '' && m[2] === '')) return null;
  return { min: m[1] === '' ? 0 : Number(m[1]), max: m[2] === '' ? Infinity : Number(m[2]) };
}

/** Reads filters from a query string. Unknown or tampered values fall back to defaults. */
export function parseFilters(search, cityIds = []) {
  const params = new URLSearchParams(search);
  const knownCategories = CATEGORIES.map((c) => c.key);

  const city = params.get('city') ?? '';
  const categories = [];
  for (const value of params.getAll('category').flatMap((v) => v.split(','))) {
    if (knownCategories.includes(value) && !categories.includes(value)) categories.push(value);
  }
  const duration = params.get('duration') ?? '';
  const sort = params.get('sort') ?? '';

  return {
    city: cityIds.includes(city) ? city : '',
    categories,
    duration: DURATION_OPTIONS.some((o) => o.value === duration) ? duration : '',
    sort: SORT_OPTIONS.some((o) => o.value === sort) ? sort : 'recommended',
  };
}

/** The shortest query string that reproduces the filters ("" when they're all defaults). */
export function toSearch(filters) {
  const params = new URLSearchParams();
  if (filters.city) params.set('city', filters.city);
  if (filters.categories.length) params.set('category', filters.categories.join(','));
  if (filters.duration) params.set('duration', filters.duration);
  if (filters.sort && filters.sort !== 'recommended') params.set('sort', filters.sort);
  const text = params.toString().replace(/%2C/g, ',');
  return text ? `?${text}` : '';
}

export function filterAdventures(list, filters) {
  const range = parseDuration(filters.duration);
  return list.filter((a) => {
    if (filters.city && a.city !== filters.city) return false;
    if (filters.categories.length && !filters.categories.includes(a.category)) return false;
    if (range && (a.duration < range.min || a.duration > range.max)) return false;
    return true;
  });
}

export function sortAdventures(list, sort) {
  const copy = [...list];
  const by = {
    'price-asc': (a, b) => a.costPerHead - b.costPerHead,
    'price-desc': (a, b) => b.costPerHead - a.costPerHead,
    'duration-asc': (a, b) => a.duration - b.duration,
    'duration-desc': (a, b) => b.duration - a.duration,
  }[sort];
  return by ? copy.sort(by) : copy;
}

export function isFiltered(filters) {
  return Boolean(filters.categories.length || filters.duration);
}

/** Matches on name, region and tagline, ignoring case and accents. */
export function searchCities(cities, query) {
  const q = normalise(query);
  if (!q) return cities;
  return cities.filter((c) => normalise(`${c.city} ${c.region} ${c.tagline}`).includes(q));
}
