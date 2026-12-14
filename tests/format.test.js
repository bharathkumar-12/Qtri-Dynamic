import { describe, expect, it } from 'vitest';
import {
  addDays,
  formatDateLong,
  formatDateShort,
  formatDuration,
  formatINR,
  formatTime,
  normalise,
  parseISODate,
  pluralize,
  toISODate,
} from '../frontend/modules/format.js';

describe('dates', () => {
  it('parses strict local calendar dates and rejects the rest', () => {
    expect(parseISODate('2026-01-03')).toEqual(new Date(2026, 0, 3));
    for (const bad of [
      '2026-02-30',
      '2026-13-01',
      '2026-1-3',
      '03/01/2026',
      '',
      null,
      undefined,
      20260103,
      '2026-01-03T00:00',
    ]) {
      expect(parseISODate(bad), String(bad)).toBeNull();
    }
  });

  it('round-trips through toISODate, including month and year ends', () => {
    expect(toISODate(new Date(2026, 0, 3))).toBe('2026-01-03');
    expect(toISODate(addDays(new Date(2026, 11, 31), 1))).toBe('2027-01-01');
    expect(toISODate(addDays(new Date(2028, 1, 28), 1))).toBe('2028-02-29');
  });

  it('formats for people', () => {
    // ICU versions differ on the comma after the month, so allow either.
    expect(formatDateLong('2026-01-03')).toMatch(/^Sat,? 3 Jan,? 2026$/);
    expect(formatDateShort('2026-01-03')).toBe('3 Jan');
    expect(formatDateLong('nonsense')).toBe('');
    expect(formatTime('05:30')).toBe('5:30 am');
    expect(formatTime('00:15')).toBe('12:15 am');
    expect(formatTime('12:00')).toBe('12:00 pm');
    expect(formatTime('19:30')).toBe('7:30 pm');
    expect(formatTime('late')).toBe('');
  });
});

describe('text and money', () => {
  it('formats rupees with Indian grouping', () => {
    expect(formatINR(1200)).toBe('₹1,200');
    expect(formatINR(125000)).toBe('₹1,25,000');
  });

  it('pluralises', () => {
    expect(formatDuration(1)).toBe('1 hour');
    expect(formatDuration(3)).toBe('3 hours');
    expect(pluralize(1, 'guest')).toBe('1 guest');
    expect(pluralize(2, 'guest')).toBe('2 guests');
    expect(pluralize(0, 'city', 'cities')).toBe('0 cities');
  });

  it('normalises search text', () => {
    expect(normalise('  Pondichéry   BEACH ')).toBe('pondichery beach');
  });
});
