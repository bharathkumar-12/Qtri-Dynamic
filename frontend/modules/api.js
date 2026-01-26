// Local-only data adapter (backend independent).
// Uses mock datasets and localStorage for reservations.

import { mockCities, mockAdventures, getAdventuresByCity } from './mockData.js';

const DATA_MODE = 'local';
const RESERVATION_KEY = 'mock-reservations';

function getCities() {
  return Promise.resolve(mockCities);
}

function getAdventures(cityId) {
  return Promise.resolve(getAdventuresByCity(cityId));
}

function getAdventureDetail(adventureId) {
  const found = mockAdventures.find((adv) => adv.id === adventureId) || null;
  if (!found) return Promise.resolve(null);
  return Promise.resolve({
    id: found.id,
    name: found.name,
    subtitle: found.subtitle || found.name,
    content: found.content || 'Offline fallback description.',
    images: found.images || [found.image].filter(Boolean),
    costPerHead: found.costPerHead || 0,
    available: found.available !== false,
    reserved: found.reserved || false,
  });
}

function getReservations() {
  try {
    const raw = localStorage.getItem(RESERVATION_KEY);
    return Promise.resolve(raw ? JSON.parse(raw) : []);
  } catch (err) {
    return Promise.resolve([]);
  }
}

function createReservation(payload) {
  const adventure = mockAdventures.find((adv) => adv.id === payload.adventure);
  const price = adventure ? adventure.costPerHead * payload.person : 0;
  const record = {
    id: `r_${Date.now()}`,
    name: payload.name,
    adventure: payload.adventure,
    adventureName: adventure ? adventure.name : 'Adventure',
    person: payload.person,
    date: payload.date,
    price,
    time: new Date().toISOString(),
  };

  try {
    const raw = localStorage.getItem(RESERVATION_KEY);
    const list = raw ? JSON.parse(raw) : [];
    list.push(record);
    localStorage.setItem(RESERVATION_KEY, JSON.stringify(list));
    return Promise.resolve({ ok: true, data: record });
  } catch (err) {
    return Promise.resolve({ ok: false, error: 'storage_failed' });
  }
}

export {
  DATA_MODE,
  getCities,
  getAdventures,
  getAdventureDetail,
  getReservations,
  createReservation,
};
