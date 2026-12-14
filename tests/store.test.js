import { beforeEach, describe, expect, it } from 'vitest';
import { KEYS, createStore, migrateLegacyBooking, normalizeBooking } from '../frontend/modules/store.js';
import { createApi } from '../frontend/modules/api.js';

/** A stand-in for window.localStorage that can also fail on demand. */
function fakeStorage(initial = {}) {
  const data = { ...initial };
  return {
    data,
    failWrites: false,
    getItem(k) {
      return k in data ? data[k] : null;
    },
    setItem(k, v) {
      if (this.failWrites) throw new Error('QuotaExceededError');
      data[k] = String(v);
    },
    removeItem(k) {
      delete data[k];
    },
  };
}

const valid = {
  id: 'QT-ABC234',
  adventureId: 'goa-cycle-01',
  adventureName: 'Old Goa Cycle Trail',
  city: 'goa',
  name: 'Asha Rao',
  date: '2026-12-20',
  start: '07:00',
  guests: 2,
  pricePerHead: 900,
  total: 1800,
  status: 'confirmed',
  createdAt: '2026-12-01T10:00:00.000Z',
};

describe('normalizeBooking', () => {
  it('keeps good records and drops unknown fields', () => {
    expect(normalizeBooking({ ...valid, isAdmin: true, __proto__: { x: 1 } })).toEqual(valid);
  });

  it('rejects records it cannot trust', () => {
    const bad = [
      null,
      'string',
      42,
      [],
      {},
      { ...valid, id: '' },
      { ...valid, id: 'x'.repeat(41) },
      { ...valid, date: '2026-02-30' },
      { ...valid, date: 'soon' },
      { ...valid, guests: 0 },
      { ...valid, guests: 1.5 },
      { ...valid, guests: 500 },
      { ...valid, guests: 'many' },
      { ...valid, total: -1 },
      { ...valid, total: 'free' },
      { ...valid, total: Infinity },
      { ...valid, name: 42 },
      { ...valid, adventureId: null },
    ];
    for (const record of bad) expect(normalizeBooking(record), JSON.stringify(record)).toBeNull();
  });

  it('falls back to catalogue values for missing optional fields, and to "confirmed" for a bad status', () => {
    const b = normalizeBooking({
      ...valid,
      adventureName: undefined,
      city: undefined,
      start: 'later',
      status: 'weird',
    });
    expect(b).toMatchObject({ adventureName: 'Old Goa Cycle Trail', city: 'goa', start: '07:00', status: 'confirmed' });
  });
});

describe('migrating the first version’s bookings', () => {
  const legacy = {
    id: 'r_1700000000000',
    name: 'Asha',
    adventure: 'goa-cycle-01',
    adventureName: 'Old Goa Cycle Trail',
    person: '2',
    date: '2026-12-30',
    price: 1800,
    time: '2026-12-01T10:00:00.000Z',
  };

  it('maps the old shape to the new one', () => {
    expect(migrateLegacyBooking(legacy)).toMatchObject({
      id: 'r_1700000000000',
      adventureId: 'goa-cycle-01',
      guests: 2,
      total: 1800,
      pricePerHead: 900,
      city: 'goa',
      start: '07:00',
      status: 'confirmed',
    });
  });

  it('moves them over once and removes the old key', () => {
    const storage = fakeStorage({ [KEYS.legacyBookings]: JSON.stringify([legacy, { id: 'junk' }]) });
    const store = createStore(storage);
    expect(store.bookings()).toHaveLength(1);
    expect(KEYS.legacyBookings in storage.data).toBe(false);
    expect(JSON.parse(storage.data[KEYS.bookings])).toHaveLength(1);
    expect(createStore(storage).bookings()).toHaveLength(1); // second load: still there, no re-migration
  });
});

describe('the store', () => {
  let storage;
  let store;
  beforeEach(() => {
    storage = fakeStorage();
    store = createStore(storage);
  });

  it('adds bookings with a fresh reference, newest first, and persists them', () => {
    const a = store.addBooking({ ...valid, id: undefined });
    const b = store.addBooking({ ...valid, id: undefined, date: '2026-12-21' });
    expect(a.id).toMatch(/^QT-/);
    expect(a.id).not.toBe(b.id);
    expect(store.bookings().map((x) => x.date)).toEqual(['2026-12-21', '2026-12-20']);
    expect(createStore(storage).bookings()).toHaveLength(2);
  });

  it('cancels a booking and keeps it, marked', () => {
    const { id } = store.addBooking({ ...valid, id: undefined });
    const cancelled = store.cancelBooking(id, new Date('2026-12-14T10:00:00Z'));
    expect(cancelled).toMatchObject({ status: 'cancelled', cancelledAt: '2026-12-14T10:00:00.000Z' });
    expect(store.bookings()).toHaveLength(1);
    expect(store.cancelBooking('QT-NOPE00')).toBeNull();
  });

  it('clears everything', () => {
    store.addBooking({ ...valid, id: undefined });
    store.clearBookings();
    expect(createStore(storage).bookings()).toEqual([]);
  });

  it('returns copies, so callers cannot change stored data by accident', () => {
    store.addBooking({ ...valid, id: undefined });
    store.bookings()[0].guests = 99;
    expect(store.bookings()[0].guests).toBe(2);
  });

  it('toggles saved adventures and ignores junk ids on load', () => {
    expect(store.toggleSaved('goa-cycle-01')).toBe(true);
    expect(store.isSaved('goa-cycle-01')).toBe(true);
    expect(store.toggleSaved('goa-cycle-01')).toBe(false);
    storage.data[KEYS.saved] = JSON.stringify(['a', 'a', 7, null, 'x'.repeat(100), 'b']);
    expect(createStore(storage).savedIds()).toEqual(['a', 'b']);
  });

  it('notifies subscribers and stops after unsubscribe', () => {
    let calls = 0;
    const off = store.subscribe(() => {
      calls += 1;
    });
    store.toggleSaved('goa-cycle-01');
    store.addBooking({ ...valid, id: undefined });
    off();
    store.clearBookings();
    expect(calls).toBe(2);
  });

  it('shrugs off corrupt storage', () => {
    for (const junk of ['{not json', '{"a":1}', 'null', '"text"', '']) {
      const s = createStore(fakeStorage({ [KEYS.bookings]: junk, [KEYS.saved]: junk }));
      expect(s.bookings()).toEqual([]);
      expect(s.savedIds()).toEqual([]);
    }
  });

  it('keeps working in memory when storage refuses writes, and says so', () => {
    storage.failWrites = true;
    const s = createStore(storage);
    expect(s.persistent).toBe(true);
    s.addBooking({ ...valid, id: undefined });
    expect(s.persistent).toBe(false);
    expect(s.bookings()).toHaveLength(1);
  });

  it('works without any storage at all', () => {
    const s = createStore(null);
    expect(s.persistent).toBe(false);
    s.addBooking({ ...valid, id: undefined });
    expect(s.bookings()).toHaveLength(1);
  });
});

describe('the api on top of the store', () => {
  const NOW = new Date(2026, 11, 14, 10, 0);
  const make = () => createApi({ store: createStore(fakeStorage()), now: () => NOW });

  async function openDate(api, adventureId, guests) {
    for (let i = 3; i < 60; i += 1) {
      const d = new Date(2026, 11, 14 + i);
      const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
      if ((await api.getAvailability(adventureId, iso)).spots >= guests) return iso;
    }
    throw new Error('no open date');
  }

  it('lists cities with a count and a "from" price', async () => {
    const cities = await make().getCities();
    expect(cities).toHaveLength(20);
    const goa = cities.find((c) => c.id === 'goa');
    expect(goa).toMatchObject({ count: 3, fromPrice: 900 });
    expect(goa.categories).toEqual(expect.arrayContaining(['Beaches', 'Cycling', 'Party']));
  });

  it('returns null for unknown ids instead of throwing', async () => {
    const api = make();
    expect(await api.getAdventure('nope')).toBeNull();
    expect(await api.getCity('nope')).toBeNull();
    expect((await api.createBooking({ adventureId: 'nope', name: 'A B', date: '2026-12-30', guests: 1 })).ok).toBe(
      false,
    );
  });

  it('books, and the booking uses up spots on that date', async () => {
    const api = make();
    const date = await openDate(api, 'goa-cycle-01', 3);
    const before = (await api.getAvailability('goa-cycle-01', date)).spots;
    const r = await api.createBooking({ adventureId: 'goa-cycle-01', name: 'Asha Rao', date, guests: 2 });
    expect(r.ok).toBe(true);
    expect(r.booking).toMatchObject({ adventureName: 'Old Goa Cycle Trail', total: 1800, status: 'confirmed', date });
    expect((await api.getAvailability('goa-cycle-01', date)).spots).toBe(before - 2);
  });

  it('refuses to oversell the same date', async () => {
    const api = make();
    const date = await openDate(api, 'goa-cycle-01', 3);
    const left = (await api.getAvailability('goa-cycle-01', date)).spots;
    expect((await api.createBooking({ adventureId: 'goa-cycle-01', name: 'Asha Rao', date, guests: left })).ok).toBe(
      true,
    );
    const second = await api.createBooking({ adventureId: 'goa-cycle-01', name: 'Ravi K', date, guests: 1 });
    expect(second.ok).toBe(false);
    expect(second.errors.date).toMatch(/fully booked/);
  });

  it('cancels with free cancellation and gives the spots back', async () => {
    const api = make();
    const date = await openDate(api, 'goa-cycle-01', 3);
    const before = (await api.getAvailability('goa-cycle-01', date)).spots;
    const { booking } = await api.createBooking({ adventureId: 'goa-cycle-01', name: 'Asha Rao', date, guests: 2 });
    const r = await api.cancelBooking(booking.id);
    expect(r.ok).toBe(true);
    expect(r.booking.status).toBe('cancelled');
    expect((await api.getAvailability('goa-cycle-01', date)).spots).toBe(before);
    expect((await api.cancelBooking(booking.id)).ok).toBe(false); // already cancelled
    expect((await api.cancelBooking('QT-MISS00')).ok).toBe(false);
  });

  it('will not cancel inside the 24-hour window', async () => {
    const store = createStore(fakeStorage());
    store.addBooking({ ...valid, id: undefined, date: '2026-12-15', start: '07:00' });
    const api = createApi({ store, now: () => NOW });
    const [b] = await api.listBookings();
    const r = await api.cancelBooking(b.id);
    expect(r.ok).toBe(false);
    expect(r.error).toMatch(/24 hours/);
  });

  it('lists saved adventures that exist and ignores ones that do not', async () => {
    const api = make();
    expect(await api.toggleSaved('goa-cycle-01')).toBe(true);
    expect(await api.toggleSaved('ghost')).toBe(false);
    expect((await api.listSaved()).map((a) => a.id)).toEqual(['goa-cycle-01']);
  });
});
