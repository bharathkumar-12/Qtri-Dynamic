import { describe, expect, it } from 'vitest';
import { ADVENTURES, CATEGORIES, CATEGORY_INFO, CITIES } from '../frontend/modules/catalog.js';

describe('catalogue integrity', () => {
  it('has unique ids and every adventure points at a real city and category', () => {
    const cityIds = new Set(CITIES.map((c) => c.id));
    const categories = new Set(CATEGORIES.map((c) => c.key));
    const seen = new Set();
    for (const a of ADVENTURES) {
      expect(seen.has(a.id), `duplicate id ${a.id}`).toBe(false);
      seen.add(a.id);
      expect(cityIds.has(a.city), `${a.id} city`).toBe(true);
      expect(categories.has(a.category), `${a.id} category`).toBe(true);
    }
  });

  it('gives every adventure the fields the pages rely on', () => {
    for (const a of ADVENTURES) {
      expect(a.name, a.id).toBeTruthy();
      expect(a.subtitle, a.id).toBeTruthy();
      expect(a.about.length, a.id).toBeGreaterThan(60);
      expect(a.highlights, a.id).toHaveLength(3);
      expect(a.meeting, a.id).toBeTruthy();
      expect(Number.isInteger(a.duration) && a.duration > 0, a.id).toBe(true);
      expect(Number.isInteger(a.costPerHead) && a.costPerHead > 0, a.id).toBe(true);
      expect(Number.isInteger(a.maxGroup) && a.maxGroup >= 6, a.id).toBe(true);
      expect(a.start, a.id).toMatch(/^([01]\d|2[0-3]):[0-5]\d$/);
      expect(['Easy', 'Moderate', 'Challenging'], a.id).toContain(a.difficulty);
    }
  });

  it('has three adventures per city and defaults for every category', () => {
    for (const city of CITIES) expect(ADVENTURES.filter((a) => a.city === city.id)).toHaveLength(3);
    for (const { key } of CATEGORIES) {
      expect(CATEGORY_INFO[key].includes.length).toBeGreaterThan(0);
      expect(CATEGORY_INFO[key].bring.length).toBeGreaterThan(0);
    }
  });

  it('keeps the ids earlier versions used, so old links and bookings still resolve', () => {
    const ids = new Set(ADVENTURES.map((a) => a.id));
    for (const id of ['goa-cycle-01', 'mumbai-beach-01', 'leh-hill-01', 'udaipur-party-01', 'coorg-beach-01']) {
      expect(ids.has(id)).toBe(true);
    }
    expect(CITIES.map((c) => c.id)).toEqual(expect.arrayContaining(['goa', 'bengaluru', 'rishikesh']));
  });
});
