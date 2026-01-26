import config from '../conf/index.js';
import { fetchWithResilience } from './api.js';

const cityFallback = [
  {
    id: 'fallback-goa',
    city: 'Goa',
    description: 'Coastal escapes and sunsets',
    image:
      'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=800&q=80',
  },
];

function setStatusBanner(message, tone = 'warning') {
  const banner = document.getElementById('status-banner');
  if (!banner) return;
  if (!message) {
    banner.style.display = 'none';
    return;
  }
  banner.textContent = message;
  banner.className = `info-banner ${tone}`;
  banner.style.display = 'flex';
}

function showSkeletons(count = 6) {
  const container = document.getElementById('data');
  if (!container) return;
  container.innerHTML = '';
  Array.from({ length: count }).forEach(() => {
    const sk = document.createElement('div');
    sk.className = 'card-skeleton col-lg-4 col-md-6 mb-4';
    sk.innerHTML = `
      <div class="shimmer thumb"></div>
      <div class="shimmer line"></div>
      <div class="shimmer line short"></div>
    `;
    container.appendChild(sk);
  });
}

function renderEmptyState(message) {
  const container = document.getElementById('data');
  if (!container) return;
  container.innerHTML = `<div class="empty-card">${message}</div>`;
}

async function init() {
  showSkeletons();
  const cities = await fetchCities();

  const container = document.getElementById('data');
  if (container) container.innerHTML = '';

  if (cities && cities.length) {
    cities.forEach((key) => {
      addCityToDOM(key.id, key.city, key.description, key.image);
    });
  } else {
    renderEmptyState('No cities to show right now.');
  }
}
//Implementation of fetch call
async function fetchCities() {
  // TODO: MODULE_CITIES
  // 1. Fetch cities using the Backend API and return the data
  const { data, fromCache, error } = await fetchWithResilience(
    `${config.backendEndpoint}/cities`,
    { cacheKey: 'cities', fallback: cityFallback },
  );

  if (error) {
    setStatusBanner(
      fromCache
        ? 'Offline: showing cached cities.'
        : "Couldn't reach the server. Showing fallback data.",
      'warning',
    );
  } else {
    setStatusBanner(null);
  }

  return data;
}

//Implementation of DOM manipulation to add cities
function addCityToDOM(id, city, description, image) {
  // TODO: MODULE_CITIES
  // 1. Populate the City details and insert those details into the DOM
  // Get a reference to the container element where the city cards will be inserted
  const container = document.getElementById('data'); // Replace 'cityContainer' with the actual ID of the container element

  // Create a new city card element
  const card = document.createElement('div');
  card.classList.add('tile');
  card.classList.add('col-lg-4'); // Add CSS class or classes to style the city card as desired
  card.classList.add('mb-4');
  card.classList.add('col-lg-4');

  // Create the content of the city card
  const cityName = document.createElement('h3');
  cityName.classList.add('tile-text');
  cityName.textContent = city;

  const cityDescription = document.createElement('p');
  cityDescription.classList.add('tile-desc');
  cityDescription.textContent = description;

  const cityImage = document.createElement('img');
  cityImage.src = image;
  cityImage.alt = city;

  const adventuresLink = document.createElement('a');
  adventuresLink.href = `pages/adventures/?city=${id}`;
  adventuresLink.id = id;
  // Append the content to the city card

  card.appendChild(cityDescription);
  card.appendChild(adventuresLink);
  adventuresLink.appendChild(cityImage);
  card.appendChild(cityName);
  // Set the city ID as a data attribute on the city card
  card.dataset.cityId = id;
  // Append the city card to the container element
  container.appendChild(card);
}

export { init, fetchCities, addCityToDOM };
