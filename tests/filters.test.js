import { describe, expect, it } from 'vitest';
import { ADVENTURES, CITIES } from '../frontend/modules/catalog.js';
import {
  DEFAULT_FILTERS,
  filterAdventures,
  isFiltered,
  parseDuration,
  parseFilters,
  searchCities,
  sortAdventures,
  toSearch,
} from '../frontend/modules/filters.js';

const cityIds = CITIES.map((c) => c.id);

describe('duration ranges', () => {
  it('parses open and closed ranges', () => {
    expect(parseDuration('_2')).toEqual({ min: 0, max: 2 });
    expect(parseDuration('3_4')).toEqual({ min: 3, max: 4 });
    expect(parseDuration('5_')).toEqual({ min: 5, max: Infinity });
  });
  it('treats empty and malformed values as "any"', () => {
    for (const v of ['', '_', 'abc', '3-4', null, undefined]) expect(parseDuration(v), String(v)).toBeNull();
  });
});

describe('reading filters from the URL', () => {
  it('reads valid values', () => {
    expect(parseFilters('?city=goa&category=Cycling,Party&duration=3_4&sort=price-asc', cityIds)).toEqual({
      city: 'goa',
      categories: ['Cycling', 'Party'],
      duration: '3_4',
      sort: 'price-asc',
    });
  });

  it('accepts repeated category parameters and removes duplicates', () => {
    expect(parseFilters('?category=Cycling&category=Party&category=Cycling', cityIds).categories).toEqual([
      'Cycling',
      'Party',
    ]);
  });

  it('ignores anything it does not recognise, so a tampered URL can only fall back to defaults', () => {
    const f = parseFilters('?city=atlantis&category=<script>,Hiking&duration=99_&sort=random', cityIds);
    expect(f).toEqual({ ...DEFAULT_FILTERS, categories: [] });
  });

  it('writes back the shortest query that reproduces the filters', () => {
    expect(toSearch(DEFAULT_FILTERS)).toBe('');
    expect(toSearch({ city: 'goa', categories: ['Cycling', 'Party'], duration: '', sort: 'recommended' })).toBe(
      '?city=goa&category=Cycling,Party',
    );
    const f = { city: 'leh', categories: ['Hillside'], duration: '5_', sort: 'duration-desc' };
    expect(parseFilters(toSearch(f), cityIds)).toEqual(f);
  });
});

describe('filtering and sorting', () => {
  it('filters by city, category and duration, alone or together', () => {
    const goa = filterAdventures(ADVENTURES, { ...DEFAULT_FILTERS, city: 'goa' });
    expect(goa).toHaveLength(3);
    const cycling = filterAdventures(ADVENTURES, { ...DEFAULT_FILTERS, categories: ['Cycling'] });
    expect(cycling.length).toBeGreaterThan(10);
    expect(cycling.every((a) => a.category === 'Cycling')).toBe(true);
    const both = filterAdventures(ADVENTURES, { ...DEFAULT_FILTERS, categories: ['Cycling', 'Party'], duration: '_2' });
    expect(both.length).toBeGreaterThan(0);
    expect(both.every((a) => ['Cycling', 'Party'].includes(a.category) && a.duration <= 2)).toBe(true);
    expect(filterAdventures(ADVENTURES, { ...DEFAULT_FILTERS, duration: '5_' }).every((a) => a.duration >= 5)).toBe(
      true,
    );
  });

  it('can come back empty', () => {
    expect(filterAdventures(ADVENTURES, { ...DEFAULT_FILTERS, city: 'goa', categories: ['Hillside'] })).toEqual([]);
  });

  it('sorts without mutating the input', () => {
    const copy = [...ADVENTURES];
    const asc = sortAdventures(ADVENTURES, 'price-asc');
    expect(ADVENTURES).toEqual(copy);
    expect(asc[0].costPerHead).toBeLessThanOrEqual(asc[1].costPerHead);
    expect(asc.at(-1).costPerHead).toBe(Math.max(...ADVENTURES.map((a) => a.costPerHead)));
    expect(sortAdventures(ADVENTURES, 'duration-desc')[0].duration).toBe(
      Math.max(...ADVENTURES.map((a) => a.duration)),
    );
    expect(sortAdventures(ADVENTURES, 'recommended')).toEqual(ADVENTURES);
  });

  it('reports whether anything beyond the city is applied', () => {
    expect(isFiltered(DEFAULT_FILTERS)).toBe(false);
    expect(isFiltered({ ...DEFAULT_FILTERS, city: 'goa' })).toBe(false);
    expect(isFiltered({ ...DEFAULT_FILTERS, duration: '_2' })).toBe(true);
    expect(isFiltered({ ...DEFAULT_FILTERS, categories: ['Party'] })).toBe(true);
  });
});

describe('city search', () => {
  it('matches name, region and tagline, ignoring case and accents', () => {
    expect(searchCities(CITIES, 'GOA').map((c) => c.id)).toContain('goa');
    expect(searchCities(CITIES, 'Pondichérry').map((c) => c.id)).toEqual(['pondicherry']);
    expect(
      searchCities(CITIES, 'himachal')
        .map((c) => c.id)
        .sort(),
    ).toEqual(['manali', 'shimla']);
    expect(searchCities(CITIES, 'backwaters').map((c) => c.id)).toEqual(['kochi']);
  });
  it('returns everything for an empty query and nothing for a miss', () => {
    expect(searchCities(CITIES, '   ')).toHaveLength(CITIES.length);
    expect(searchCities(CITIES, 'zzzz')).toEqual([]);
  });
});
