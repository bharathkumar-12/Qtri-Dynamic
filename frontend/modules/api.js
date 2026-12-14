// The data layer. Pages talk only to this module, and it is deliberately async,
// the way a network client would be. Today it serves the bundled catalogue and
// keeps bookings in localStorage; swapping in a real backend means replacing the
// bodies below, not touching the pages. The REST shape it would map to is in
// ARCHITECTURE.md.

import { ADVENTURES, CITIES } from './catalog.js';
import { canCancel, isBookableDate, nextAvailable, spotsLeft, validateBooking } from './booking.js';
import { createStore } from './store.js';

export function createApi({ store = createStore(), now = () => new Date() } = {}) {
  const adventureById = new Map(ADVENTURES.map((a) => [a.id, a]));
  const cityById = new Map(CITIES.map((c) => [c.id, c]));
  const withCity = (a) => ({ ...a, cityName: cityById.get(a.city)?.city ?? '' });

  return {
    store,

    async getCities() {
      return CITIES.map((city) => {
        const list = ADVENTURES.filter((a) => a.city === city.id);
        return {
          ...city,
          count: list.length,
          fromPrice: Math.min(...list.map((a) => a.costPerHead)),
          categories: [...new Set(list.map((a) => a.category))],
        };
      });
    },

    async getCity(id) {
      return cityById.get(id) ?? null;
    },

    async getAdventures() {
      return ADVENTURES.map(withCity);
    },

    async getAdventure(id) {
      const found = adventureById.get(id);
      return found ? withCity(found) : null;
    },

    /** How many places are left on a date, taking this browser's own bookings into account. */
    async getAvailability(adventureId, date) {
      const adventure = adventureById.get(adventureId);
      if (!adventure) return { bookable: false, spots: 0 };
      const bookable = isBookableDate(date, now());
      return { bookable, spots: bookable ? spotsLeft(adventure, date, store.bookings()) : 0 };
    },

    async getNextAvailable(adventureId, fromDate, count = 3) {
      const adventure = adventureById.get(adventureId);
      return adventure ? nextAvailable(adventure, fromDate, store.bookings(), count, now()) : [];
    },

    /** @returns {Promise<{ok: true, booking: object} | {ok: false, errors: object}>} */
    async createBooking(input) {
      const adventure = adventureById.get(input?.adventureId);
      if (!adventure) return { ok: false, errors: { form: 'That adventure no longer exists.' } };
      const checked = validateBooking(input, adventure, store.bookings(), now());
      if (!checked.ok) return checked;
      return { ok: true, booking: store.addBooking(checked.value) };
    },

    async listBookings() {
      return store.bookings();
    },

    async cancelBooking(id) {
      const booking = store.bookings().find((b) => b.id === id);
      if (!booking) return { ok: false, error: 'We couldn’t find that booking.' };
      if (!canCancel(booking, now())) return { ok: false, error: 'Free cancellation ended 24 hours before the start.' };
      return { ok: true, booking: store.cancelBooking(id, now()) };
    },

    async clearBookings() {
      store.clearBookings();
    },

    async listSaved() {
      return store
        .savedIds()
        .map((id) => adventureById.get(id))
        .filter(Boolean)
        .map(withCity);
    },

    async toggleSaved(id) {
      return adventureById.has(id) ? store.toggleSaved(id) : false;
    },
  };
}

let shared;
/** One shared instance per page, created on first use. */
export function getApi() {
  shared ??= createApi();
  return shared;
}
