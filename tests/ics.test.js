import { describe, expect, it } from 'vitest';
import { ADVENTURES } from '../frontend/modules/catalog.js';
import { buildICS, escapeText, foldLine } from '../frontend/modules/ics.js';

const adventure = ADVENTURES.find((a) => a.id === 'darjeeling-hill-01'); // 03:45 start, 4 hours
const booking = {
  id: 'QT-ABC234',
  adventureId: adventure.id,
  adventureName: adventure.name,
  name: 'Asha; Rao, Jr.',
  date: '2026-12-20',
  start: '03:45',
  guests: 2,
};
const NOW = new Date(Date.UTC(2026, 11, 14, 4, 30, 0));

describe('calendar export', () => {
  const text = buildICS(booking, adventure, NOW);
  const lines = text.replace(/\r\n /g, '').split('\r\n');

  it('is a well-formed calendar with CRLF line endings', () => {
    expect(lines[0]).toBe('BEGIN:VCALENDAR');
    expect(lines.at(-2)).toBe('END:VCALENDAR');
    expect(lines.at(-1)).toBe('');
    expect(text).not.toMatch(/[^\r]\n/);
    expect(lines.filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(lines.filter((l) => l === 'END:VEVENT')).toHaveLength(1);
  });

  it('puts the trip at the right local time, for its real duration', () => {
    expect(lines).toContain('DTSTART:20261220T034500');
    expect(lines).toContain('DTEND:20261220T074500');
    expect(lines).toContain('DTSTAMP:20261214T043000Z');
    expect(lines).toContain(`UID:${booking.id}@qtrip.invalid`);
  });

  it('escapes special characters in text fields', () => {
    expect(escapeText('a,b;c\\d\ne')).toBe('a\\,b\;c\\\\d\\ne');
    const description = lines.find((l) => l.startsWith('DESCRIPTION:Booking'));
    expect(description).toContain('booked under Asha\; Rao\\, Jr.');
    expect(description).toContain('Booking reference QT-ABC234');
  });

  it('adds a reminder', () => {
    expect(lines).toContain('BEGIN:VALARM');
    expect(lines).toContain('TRIGGER:-PT12H');
  });

  it('refuses a booking without a usable date', () => {
    expect(() => buildICS({ ...booking, date: 'soon' }, adventure, NOW)).toThrow();
  });
});

describe('line folding', () => {
  it('leaves short lines alone', () => {
    expect(foldLine('SUMMARY:Short')).toBe('SUMMARY:Short');
  });

  it('folds at 75 octets and unfolds back to the original', () => {
    const long = `DESCRIPTION:${'word '.repeat(60)}`;
    const folded = foldLine(long);
    const parts = folded.split('\r\n');
    expect(parts.length).toBeGreaterThan(1);
    const enc = new TextEncoder();
    for (const part of parts) expect(enc.encode(part).length).toBeLessThanOrEqual(75);
    for (const part of parts.slice(1)) expect(part.startsWith(' ')).toBe(true);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
  });

  it('never splits a multi-byte character', () => {
    const long = `SUMMARY:${'सुबह की सैर '.repeat(12)}`;
    const folded = foldLine(long);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
    expect(folded).not.toContain('�');
  });
});
