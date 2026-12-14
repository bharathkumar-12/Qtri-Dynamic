// Persistence in localStorage. Everything read back is treated as untrusted: it
// may be stale, hand-edited or from an older version, so each record is checked
// and rebuilt field by field before the app sees it.
//
// If storage is blocked (private mode, full disk, policy) the store keeps working
// in memory and reports `persistent === false` so the UI can say so.

import { ADVENTURES } from './catalog.js';
import { parseISODate } from './format.js';
import { newBookingId } from './booking.js';

export const KEYS = {
  bookings: 'qtrip.bookings.v1',
  saved: 'qtrip.saved.v1',
  legacyBookings: 'mock-reservations', // written by earlier versions
};

const MAX_BOOKINGS = 200;
const MAX_SAVED = 200;
const STATUSES = ['confirmed', 'cancelled'];

const isText = (v, max) => typeof v === 'string' && v.length > 0 && v.length <= max;
const isoOrNow = (v) =>
  typeof v === 'string' && !Number.isNaN(Date.parse(v)) ? new Date(v).toISOString() : new Date().toISOString();

/** Rebuilds one booking from untrusted data, or returns null if it can't be trusted. */
export function normalizeBooking(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (!isText(raw.id, 40) || !isText(raw.adventureId, 80) || !isText(raw.name, 120)) return null;
  if (!parseISODate(raw.date)) return null;
  const guests = Number(raw.guests);
  const total = Number(raw.total);
  if (!Number.isInteger(guests) || guests < 1 || guests > 50) return null;
  if (!Number.isFinite(total) || total < 0) return null;

  const known = ADVENTURES.find((a) => a.id === raw.adventureId);
  const booking = {
    id: raw.id,
    adventureId: raw.adventureId,
    adventureName: isText(raw.adventureName, 120) ? raw.adventureName : (known?.name ?? 'Adventure'),
    city: isText(raw.city, 40) ? raw.city : (known?.city ?? ''),
    name: raw.name,
    date: raw.date,
    start: /^\d{1,2}:\d{2}$/.test(raw.start ?? '') ? raw.start : (known?.start ?? '09:00'),
    guests,
    pricePerHead: Number.isFinite(Number(raw.pricePerHead)) ? Number(raw.pricePerHead) : Math.round(total / guests),
    total,
    status: STATUSES.includes(raw.status) ? raw.status : 'confirmed',
    createdAt: isoOrNow(raw.createdAt),
  };
  if (booking.status === 'cancelled') booking.cancelledAt = isoOrNow(raw.cancelledAt);
  return booking;
}

/** Turns a record written by the first version of the app into the current shape. */
export function migrateLegacyBooking(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const guests = Number(raw.person);
  return normalizeBooking({
    id: String(raw.id ?? ''),
    adventureId: raw.adventure,
    adventureName: raw.adventureName,
    name: raw.name,
    date: raw.date,
    guests,
    total: raw.price,
    createdAt: raw.time,
    status: 'confirmed',
  });
}

function parseList(text) {
  if (!text) return null;
  try {
    const data = JSON.parse(text);
    return Array.isArray(data) ? data : null;
  } catch {
    return null;
  }
}

function browserStorage() {
  try {
    const storage = globalThis.localStorage;
    const probe = '__qtrip_probe__';
    storage.setItem(probe, '1');
    storage.removeItem(probe);
    return storage;
  } catch {
    return null;
  }
}

export function createStore(storage = browserStorage()) {
  const memory = new Map();
  const listeners = new Set();
  let persistent = Boolean(storage);
  let bookings = [];
  let saved = [];

  const read = (key) => {
    try {
      return storage ? storage.getItem(key) : (memory.get(key) ?? null);
    } catch {
      return memory.get(key) ?? null;
    }
  };

  const write = (key, value) => {
    memory.set(key, value);
    if (!storage) return;
    try {
      storage.setItem(key, value);
    } catch {
      persistent = false; // keep going in memory; the UI can warn
    }
  };

  function load() {
    let list = parseList(read(KEYS.bookings));
    if (list === null) {
      const legacy = parseList(read(KEYS.legacyBookings));
      list = legacy ? legacy.map(migrateLegacyBooking) : [];
    }
    bookings = list.map(normalizeBooking).filter(Boolean).slice(0, MAX_BOOKINGS);

    const ids = parseList(read(KEYS.saved)) ?? [];
    saved = [...new Set(ids.filter((id) => isText(id, 80)))].slice(0, MAX_SAVED);
  }

  function persistBookings() {
    write(KEYS.bookings, JSON.stringify(bookings));
  }

  function notify() {
    for (const fn of listeners) fn();
  }

  load();
  // Moving old records over once: after this the legacy key is just clutter.
  if (storage && read(KEYS.bookings) === null && read(KEYS.legacyBookings) !== null) {
    persistBookings();
    try {
      storage.removeItem(KEYS.legacyBookings);
    } catch {
      /* harmless */
    }
  }

  return {
    get persistent() {
      return persistent;
    },
    bookings: () => bookings.map((b) => ({ ...b })),
    savedIds: () => [...saved],
    isSaved: (id) => saved.includes(id),

    addBooking(value) {
      const taken = new Set(bookings.map((b) => b.id));
      let id = newBookingId();
      while (taken.has(id)) id = newBookingId();
      const booking = normalizeBooking({ ...value, id, status: 'confirmed', createdAt: new Date().toISOString() });
      if (!booking) throw new Error('Invalid booking');
      bookings = [booking, ...bookings].slice(0, MAX_BOOKINGS);
      persistBookings();
      notify();
      return { ...booking };
    },

    cancelBooking(id, now = new Date()) {
      const index = bookings.findIndex((b) => b.id === id);
      if (index < 0) return null;
      bookings[index] = { ...bookings[index], status: 'cancelled', cancelledAt: now.toISOString() };
      persistBookings();
      notify();
      return { ...bookings[index] };
    },

    clearBookings() {
      bookings = [];
      persistBookings();
      notify();
    },

    toggleSaved(id) {
      const next = !saved.includes(id);
      saved = next ? [id, ...saved].slice(0, MAX_SAVED) : saved.filter((x) => x !== id);
      write(KEYS.saved, JSON.stringify(saved));
      notify();
      return next;
    },

    /** Re-reads storage, e.g. after another tab changed it. */
    refresh() {
      load();
      notify();
    },

    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
  };
}
