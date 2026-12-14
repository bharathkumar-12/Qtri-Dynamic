// Booking rules. Pure functions only: no DOM, no storage, and "now" is always a
// parameter, so everything here is deterministic and unit-tested.
//
// Availability is simulated. Other travellers' bookings don't exist, so each
// (adventure, date) pair gets a fixed pseudo-random number of taken spots, and
// this browser's own confirmed bookings come off what's left.

import { hashString } from './rng.js';
import { addDays, formatDateShort, parseISODate, startOfDay, toISODate } from './format.js';

export const BOOKING_WINDOW_DAYS = 120;
export const MAX_GUESTS = 12;
export const CANCEL_CUTOFF_HOURS = 24;
export const NAME_MIN = 2;
export const NAME_MAX = 60;

export const earliestDate = (now = new Date()) => toISODate(addDays(startOfDay(now), 1));
export const latestDate = (now = new Date()) => toISODate(addDays(startOfDay(now), BOOKING_WINDOW_DAYS));

/** Bookable means from tomorrow up to the end of the window. Same-day bookings aren't offered. */
export function isBookableDate(iso, now = new Date()) {
  const date = parseISODate(iso);
  if (!date) return false;
  return iso >= earliestDate(now) && iso <= latestDate(now);
}

/** Spots already taken by people other than you. Stable for a given adventure and date. */
export function baselineTaken(adventure, iso) {
  const date = parseISODate(iso);
  if (!date) return adventure.maxGroup;
  const weekend = date.getDay() === 0 || date.getDay() === 6;
  const h = hashString(`${adventure.id}|${iso}`);
  const roll = h % 100;
  if (roll < (weekend ? 16 : 8)) return adventure.maxGroup; // sold out
  const share = ((h >>> 8) % 100) / 100; // 0 to 0.99
  const taken = Math.floor(share * adventure.maxGroup * (weekend ? 0.85 : 0.6));
  return Math.min(adventure.maxGroup, taken);
}

function ownGuests(adventure, iso, bookings) {
  return bookings
    .filter((b) => b.status === 'confirmed' && b.adventureId === adventure.id && b.date === iso)
    .reduce((sum, b) => sum + b.guests, 0);
}

export function spotsLeft(adventure, iso, bookings = []) {
  return Math.max(0, adventure.maxGroup - baselineTaken(adventure, iso) - ownGuests(adventure, iso, bookings));
}

/** The next few dates with room, starting from `fromIso`. */
export function nextAvailable(adventure, fromIso, bookings = [], count = 3, now = new Date()) {
  const found = [];
  const start = parseISODate(fromIso) ?? addDays(startOfDay(now), 1);
  for (let i = 0; i <= BOOKING_WINDOW_DAYS && found.length < count; i += 1) {
    const iso = toISODate(addDays(start, i));
    if (!isBookableDate(iso, now)) continue;
    const spots = spotsLeft(adventure, iso, bookings);
    if (spots > 0) found.push({ date: iso, spots });
  }
  return found;
}

export function priceFor(adventure, guests) {
  const n = Number.isInteger(guests) && guests > 0 ? guests : 0;
  return { perHead: adventure.costPerHead, guests: n, total: adventure.costPerHead * n };
}

/**
 * Checks what the form sent and returns either the cleaned booking or per-field messages.
 * @returns {{ ok: true, value: object } | { ok: false, errors: Record<string, string> }}
 */
export function validateBooking(input, adventure, bookings = [], now = new Date()) {
  const errors = {};

  const name = String(input?.name ?? '')
    .replace(/\s+/g, ' ')
    .trim();
  if (!name) errors.name = 'Enter the name for this booking.';
  else if (name.length < NAME_MIN || name.length > NAME_MAX) errors.name = `Use ${NAME_MIN} to ${NAME_MAX} characters.`;
  else if (/[\u0000-\u001f\u007f]/.test(name)) errors.name = 'That name has characters we can’t use.';

  const date = String(input?.date ?? '');
  let spots = 0;
  if (!date) errors.date = 'Choose a date.';
  else if (!parseISODate(date)) errors.date = 'Enter a valid date.';
  else if (!isBookableDate(date, now)) {
    errors.date = `Pick a date between ${formatDateShort(earliestDate(now))} and ${formatDateShort(latestDate(now))}.`;
  } else {
    spots = spotsLeft(adventure, date, bookings);
    if (spots === 0) errors.date = 'That day is fully booked. Try another date.';
  }

  const raw = input?.guests;
  const guests = typeof raw === 'number' ? raw : Number(String(raw ?? '').trim());
  if (!Number.isInteger(guests) || guests < 1) errors.guests = 'Choose at least one guest.';
  else if (guests > MAX_GUESTS) errors.guests = `Book up to ${MAX_GUESTS} guests at a time.`;
  else if (!errors.date && guests > spots) {
    errors.guests = spots === 1 ? 'Only 1 spot is left on that date.' : `Only ${spots} spots are left on that date.`;
  }

  if (Object.keys(errors).length) return { ok: false, errors };

  const { perHead, total } = priceFor(adventure, guests);
  return {
    ok: true,
    value: {
      adventureId: adventure.id,
      adventureName: adventure.name,
      city: adventure.city,
      name,
      date,
      start: adventure.start,
      guests,
      pricePerHead: perHead,
      total,
    },
  };
}

/** When the trip starts, in the traveller's own time zone. */
export function tripStart(booking) {
  const day = parseISODate(booking.date);
  if (!day) return null;
  const m = /^(\d{1,2}):(\d{2})$/.exec(booking.start ?? '');
  const hours = m ? Number(m[1]) : 9;
  const minutes = m ? Number(m[2]) : 0;
  return new Date(day.getFullYear(), day.getMonth(), day.getDate(), hours, minutes);
}

/** Free cancellation until 24 hours before the start. */
export function canCancel(booking, now = new Date()) {
  if (booking.status !== 'confirmed') return false;
  const start = tripStart(booking);
  if (!start) return false;
  return start.getTime() - now.getTime() >= CANCEL_CUTOFF_HOURS * 3600 * 1000;
}

/** Where a booking belongs on the trips page. */
export function bookingPhase(booking, now = new Date()) {
  if (booking.status === 'cancelled') return 'cancelled';
  return booking.date < toISODate(startOfDay(now)) ? 'past' : 'upcoming';
}

const ID_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no 0/O or 1/I

/** A short reference like QT-7K3M9P. */
export function newBookingId(random = defaultRandom) {
  let out = 'QT-';
  for (let i = 0; i < 6; i += 1) out += ID_ALPHABET[random(ID_ALPHABET.length)];
  return out;
}

function defaultRandom(max) {
  const cryptoObj = globalThis.crypto;
  if (cryptoObj?.getRandomValues) {
    const buf = new Uint32Array(1);
    cryptoObj.getRandomValues(buf);
    return buf[0] % max;
  }
  return Math.floor(Math.random() * max);
}
