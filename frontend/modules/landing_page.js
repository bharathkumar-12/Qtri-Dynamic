import { DATA_MODE, getCities } from './api.js';
import { setStatusBanner, showCardSkeletons, renderEmptyState } from './ui.js';

async function init() {
  showCardSkeletons('data', 6, 'col-lg-4 col-md-6 mb-4');
  const cities = await fetchCities();

  const container = document.getElementById('data');
  if (container) container.innerHTML = '';

  if (cities && cities.length) {
    cities.forEach((city) => {
      addCityToDOM(city);
    });
  } else {
    renderEmptyState('data', 'No cities to show right now.');
  }
}

async function fetchCities() {
  if (DATA_MODE === 'local') {
    setStatusBanner('Local data mode: backend disabled.', 'warning');
  }
  const data = await getCities();
  return data;
}

function addCityToDOM(city) {
  const container = document.getElementById('data');
  if (!container) return;

  const card = document.createElement('div');
  card.className = 'col-lg-4 col-md-6 mb-4';

  const link = document.createElement('a');
  link.href = `pages/adventures/?city=${city.id}`;
  link.className = 'card-surface tile d-block position-relative';

  const media = document.createElement('div');
  media.className = 'card-media';

  const image = document.createElement('img');
  image.src = city.image;
  image.alt = city.city;

  const label = document.createElement('div');
  label.className = 'tile-label';
  label.textContent = city.city;

  const desc = document.createElement('div');
  desc.className = 'tile-desc';
  desc.textContent = city.description;

  media.appendChild(image);
  link.appendChild(media);
  link.appendChild(desc);
  link.appendChild(label);
  card.appendChild(link);
  container.appendChild(card);
}

export { init, fetchCities, addCityToDOM };
