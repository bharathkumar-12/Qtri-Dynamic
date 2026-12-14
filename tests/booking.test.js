import { describe, expect, it } from 'vitest';
import { ADVENTURES } from '../frontend/modules/catalog.js';
import {
  BOOKING_WINDOW_DAYS,
  MAX_GUESTS,
  baselineTaken,
  bookingPhase,
  canCancel,
  earliestDate,
  isBookableDate,
  latestDate,
  nextAvailable,
  newBookingId,
  priceFor,
  spotsLeft,
  tripStart,
  validateBooking,
} from '../frontend/modules/booking.js';
import { addDays, parseISODate, toISODate } from '../frontend/modules/format.js';

const NOW = new Date(2026, 11, 14, 10, 0); // Mon 14 Dec 2026, 10:00
const adv = ADVENTURES.find((a) => a.id === 'goa-cycle-01');
const iso = (days) => toISODate(addDays(new Date(2026, 11, 14), days));

/** A date with plenty of room, so tests don't depend on the simulated availability. */
function openDate(adventure = adv, minSpots = 4) {
  for (let i = 3; i < 60; i += 1) if (spotsLeft(adventure, iso(i)) >= minSpots) return iso(i);
  throw new Error('no open date');
}
function fullDate(adventure = adv) {
  for (let i = 1; i < BOOKING_WINDOW_DAYS; i += 1) if (spotsLeft(adventure, iso(i)) === 0) return iso(i);
  throw new Error('no full date');
}
const booked = (date, guests, status = 'confirmed') => ({ adventureId: adv.id, date, guests, status });

describe('the booking window', () => {
  it('opens tomorrow and closes after 120 days', () => {
    expect(earliestDate(NOW)).toBe('2026-12-15');
    expect(latestDate(NOW)).toBe(iso(BOOKING_WINDOW_DAYS));
    expect(isBookableDate('2026-12-14', NOW)).toBe(false); // today
    expect(isBookableDate('2026-12-13', NOW)).toBe(false); // past
    expect(isBookableDate('2026-12-15', NOW)).toBe(true);
    expect(isBookableDate(latestDate(NOW), NOW)).toBe(true);
    expect(isBookableDate(iso(BOOKING_WINDOW_DAYS + 1), NOW)).toBe(false);
    expect(isBookableDate('2026-02-31', NOW)).toBe(false);
  });
});

describe('simulated availability', () => {
  it('is stable: the same adventure and date always give the same answer', () => {
    for (let i = 1; i < 30; i += 1) expect(baselineTaken(adv, iso(i))).toBe(baselineTaken(adv, iso(i)));
  });

  it('never exceeds the group size, and varies: some days are open, some are full', () => {
    const spots = Array.from({ length: BOOKING_WINDOW_DAYS }, (_, i) => spotsLeft(adv, iso(i + 1)));
    expect(Math.max(...spots)).toBeLessThanOrEqual(adv.maxGroup);
    expect(Math.min(...spots)).toBe(0);
    expect(spots.filter((s) => s > 0).length).toBeGreaterThan(spots.length / 2);
    expect(new Set(spots).size).toBeGreaterThan(3);
  });

  it('takes your own confirmed bookings off what is left, but not cancelled ones', () => {
    const date = openDate();
    const base = spotsLeft(adv, date);
    expect(spotsLeft(adv, date, [booked(date, 2)])).toBe(base - 2);
    expect(spotsLeft(adv, date, [booked(date, 2, 'cancelled')])).toBe(base);
    expect(spotsLeft(adv, date, [{ ...booked(date, 2), adventureId: 'other' }])).toBe(base);
    expect(spotsLeft(adv, date, [booked(date, 99)])).toBe(0); // clamps at zero
  });

  it('suggests the next dates with room, skipping full days', () => {
    const next = nextAvailable(adv, iso(1), [], 3, NOW);
    expect(next).toHaveLength(3);
    expect(next.every((n) => n.spots > 0 && isBookableDate(n.date, NOW))).toBe(true);
    expect(next.map((n) => n.date)).toEqual([...next.map((n) => n.date)].sort());
  });
});

describe('pricing', () => {
  it('multiplies by guests and refuses nonsense', () => {
    expect(priceFor(adv, 3)).toEqual({ perHead: adv.costPerHead, guests: 3, total: adv.costPerHead * 3 });
    expect(priceFor(adv, 0).total).toBe(0);
    expect(priceFor(adv, 1.5).total).toBe(0);
    expect(priceFor(adv, NaN).total).toBe(0);
  });
});

describe('validateBooking', () => {
  const good = () => ({ name: 'Asha Rao', date: openDate(), guests: 2 });

  it('accepts a good booking and returns a cleaned copy', () => {
    const r = validateBooking({ ...good(), name: '  Asha    Rao ', guests: '2' }, adv, [], NOW);
    expect(r.ok).toBe(true);
    expect(r.value).toMatchObject({
      adventureId: adv.id,
      name: 'Asha Rao',
      guests: 2,
      total: adv.costPerHead * 2,
      start: adv.start,
    });
  });

  it('reports every problem at once, per field', () => {
    const r = validateBooking({ name: '', date: '', guests: 0 }, adv, [], NOW);
    expect(r.ok).toBe(false);
    expect(Object.keys(r.errors).sort()).toEqual(['date', 'guests', 'name']);
  });

  it('checks the name', () => {
    expect(validateBooking({ ...good(), name: 'A' }, adv, [], NOW).errors.name).toMatch(/2 to 60/);
    expect(validateBooking({ ...good(), name: 'x'.repeat(61) }, adv, [], NOW).errors.name).toMatch(/2 to 60/);
    expect(validateBooking({ ...good(), name: 'Bad\u0007Name' }, adv, [], NOW).errors.name).toBeTruthy();
    expect(validateBooking({ ...good(), name: '<img src=x onerror=alert(1)>' }, adv, [], NOW).ok).toBe(true); // stored as text, rendered as text
  });

  it('checks the date: format, past, today, too far ahead, fully booked', () => {
    expect(validateBooking({ ...good(), date: 'tomorrow' }, adv, [], NOW).errors.date).toMatch(/valid date/);
    expect(validateBooking({ ...good(), date: iso(-1) }, adv, [], NOW).errors.date).toMatch(/Pick a date between/);
    expect(validateBooking({ ...good(), date: iso(0) }, adv, [], NOW).errors.date).toMatch(/Pick a date between/);
    expect(validateBooking({ ...good(), date: iso(BOOKING_WINDOW_DAYS + 5) }, adv, [], NOW).errors.date).toMatch(
      /Pick a date between/,
    );
    expect(validateBooking({ ...good(), date: fullDate() }, adv, [], NOW).errors.date).toMatch(/fully booked/);
  });

  it('checks guests against the spots left, including your own bookings', () => {
    const date = openDate(adv, 4);
    const left = spotsLeft(adv, date);
    const tooMany = validateBooking({ ...good(), date, guests: left + 1 }, adv, [], NOW);
    expect(tooMany.errors.guests).toMatch(/spots? (is|are) left/);
    const withOwn = validateBooking({ ...good(), date, guests: left }, adv, [booked(date, 1)], NOW);
    expect(withOwn.ok).toBe(false);
    expect(validateBooking({ ...good(), guests: MAX_GUESTS + 1 }, adv, [], NOW).errors.guests).toMatch(/up to 12/);
    expect(validateBooking({ ...good(), guests: 1.5 }, adv, [], NOW).errors.guests).toBeTruthy();
    expect(validateBooking({ ...good(), guests: 'abc' }, adv, [], NOW).errors.guests).toBeTruthy();
  });

  it('survives garbage input', () => {
    expect(validateBooking(undefined, adv, [], NOW).ok).toBe(false);
    expect(validateBooking(null, adv, [], NOW).ok).toBe(false);
    expect(validateBooking({ name: {}, date: [], guests: {} }, adv, [], NOW).ok).toBe(false);
  });
});

describe('cancelling', () => {
  const trip = (days, status = 'confirmed', start = '07:00') => ({ date: iso(days), start, status, guests: 1 });

  it('is free until 24 hours before the start', () => {
    // Now is Mon 10:00. A trip on Wed at 07:00 starts in 45 hours.
    expect(canCancel(trip(2), NOW)).toBe(true);
    // Tue 07:00 is 21 hours away: too late.
    expect(canCancel(trip(1), NOW)).toBe(false);
    // Tue 10:00 is exactly 24 hours away: still allowed.
    expect(canCancel(trip(1, 'confirmed', '10:00'), NOW)).toBe(true);
    expect(canCancel(trip(1, 'confirmed', '09:59'), NOW)).toBe(false);
  });

  it('never allows cancelling twice, or a trip that has begun', () => {
    expect(canCancel(trip(5, 'cancelled'), NOW)).toBe(false);
    expect(canCancel(trip(-1), NOW)).toBe(false);
    expect(canCancel({ date: 'broken', status: 'confirmed' }, NOW)).toBe(false);
  });

  it('works out the start time in local time, defaulting to 9:00', () => {
    expect(tripStart({ date: '2026-12-20', start: '05:30' })).toEqual(new Date(2026, 11, 20, 5, 30));
    expect(tripStart({ date: '2026-12-20' })).toEqual(new Date(2026, 11, 20, 9, 0));
    expect(tripStart({ date: 'nope' })).toBeNull();
  });

  it('sorts bookings into upcoming, past and cancelled', () => {
    expect(bookingPhase(trip(0), NOW)).toBe('upcoming'); // today still counts
    expect(bookingPhase(trip(3), NOW)).toBe('upcoming');
    expect(bookingPhase(trip(-1), NOW)).toBe('past');
    expect(bookingPhase(trip(3, 'cancelled'), NOW)).toBe('cancelled');
    expect(bookingPhase(trip(-3, 'cancelled'), NOW)).toBe('cancelled');
  });
});

describe('booking references', () => {
  it('look like QT-XXXXXX with no confusable characters', () => {
    for (let i = 0; i < 200; i += 1) expect(newBookingId()).toMatch(/^QT-[A-HJ-NP-Z2-9]{6}$/);
  });

  it('are different from one call to the next', () => {
    expect(new Set(Array.from({ length: 100 }, () => newBookingId())).size).toBe(100);
  });

  it('use the generator it is given', () => {
    expect(newBookingId(() => 0)).toBe('QT-AAAAAA');
  });
});

describe('sanity of the helpers themselves', () => {
  it('uses local dates only', () => {
    expect(parseISODate(earliestDate(NOW))).toEqual(new Date(2026, 11, 15));
  });
});
