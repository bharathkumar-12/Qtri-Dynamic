import config from '../conf/index.js';
import { fetchWithResilience } from './api.js';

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

function showSkeletons(count = 8) {
  const container = document.getElementById('data');
  if (!container) return;
  container.innerHTML = '';
  Array.from({ length: count }).forEach(() => {
    const sk = document.createElement('div');
    sk.className = 'card-skeleton col-sm-6 col-md-3 m-2';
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

//Implementation to extract city from query params
function getCityFromURL(search) {
  // TODO: MODULE_ADVENTURES
  // 1. Extract the city id from the URL's Query Param and return it
  const urlParams = new URLSearchParams(search);
  return urlParams.get('city');
}

let adventure = null;
//Implementation of fetch call with a paramterized input based on city
async function fetchAdventures(city) {
  // TODO: MODULE_ADVENTURES
  // 1. Fetch adventures using the Backend API and return the data
  const url = `${config.backendEndpoint}/adventures?city=${city}`;
  const { data, fromCache, error } = await fetchWithResilience(url, {
    cacheKey: `adventures-${city}`,
    fallback: [],
  });

  if (error) {
    setStatusBanner(
      fromCache
        ? 'Offline: showing cached adventures.'
        : "Couldn't reach the server. Try again.",
      'warning',
    );
  } else {
    setStatusBanner(null);
  }

  return data;
}
//Implementation of DOM manipulation to add adventures for the given city from list of adventures
function addAdventureToDOM(adventures) {
  // TODO: MODULE_ADVENTURES
  // 1. Populate the Adventure Cards and insert those details into the DOM
  const adventureContainer = document.getElementById('data');
  if (!adventures || adventures.length === 0) {
    renderEmptyState('No adventures match your filters yet.');
    return;
  }
  adventures.forEach((adventure) => {
    // Create a card container
    const card = document.createElement('div');
    card.classList.add('activity-card');
    card.classList.add('col-sm-6');
    card.classList.add('col-md-3');
    card.classList.add('m-2');
    // Create an anchor element for the link to adventure details
    const link = document.createElement('a');
    link.href = `detail/?adventure=${adventure.id}`;
    link.id = `${adventure.id}`;
    // Create the category banner element
    const categoryBanner = document.createElement('div');
    categoryBanner.classList.add('category-banner');
    categoryBanner.textContent = adventure.category;

    // Create the image element
    const image = document.createElement('img');
    image.src = adventure.image;
    image.alt = adventure.name;

    // Create the adventure details elements
    const adventureDetails = document.createElement('div');
    adventureDetails.classList.add('adventure-details');

    const name = document.createElement('h6');
    name.textContent = adventure.name;

    const costPerHead = document.createElement('p');
    costPerHead.textContent = `Cost per head: ${adventure.costPerHead} INR`;

    const duration = document.createElement('p');
    duration.textContent = `Duration: ${adventure.duration}`;

    // Append elements to the card container
    adventureDetails.appendChild(name);
    adventureDetails.appendChild(costPerHead);
    adventureDetails.appendChild(duration);

    link.appendChild(categoryBanner);
    link.appendChild(image);
    link.appendChild(adventureDetails);

    card.appendChild(link);

    // Append the card to the adventure container
    adventureContainer.appendChild(card);
  });
}

//Implementation of filtering by duration which takes in a list of adventures, the lower bound and upper bound of duration and returns a filtered list of adventures.
function filterByDuration(list, low, high) {
  // TODO: MODULE_FILTERS
  // 1. Filter adventures based on Duration and return filtered list
  if (!low && !high) {
    return list;
  }

  return list.filter((item) => {
    const duration = item.duration;

    if (low && high) {
      return duration >= low && duration <= high;
    } else if (low) {
      return duration >= low;
    } else if (high) {
      return duration <= high;
    }

    return false;
  });
}

//Implementation of filtering by category which takes in a list of adventures, list of categories to be filtered upon and returns a filtered list of adventures.
function filterByCategory(list, categoryList) {
  // TODO: MODULE_FILTERS
  // 1. Filter adventures based on their Category and return filtered list
  if (!categoryList || categoryList.length === 0) {
    return list;
  }

  return list.filter((item) => {
    return categoryList.includes(item.category);
  });
}

// filters object looks like this filters = { duration: "", category: [] };

//Implementation of combined filter function that covers the following cases :
// 1. Filter by duration only
// 2. Filter by category only
// 3. Filter by duration and category together

function filterFunction(list, filters) {
  // TODO: MODULE_FILTERS
  // 1. Handle the 3 cases detailed in the comments above and return the filtered list of adventures
  // 2. Depending on which filters are needed, invoke the filterByDuration() and/or filterByCategory() methods

  let filteredList = [];
  if (filters['duration'].length > 0 && filters['category'].length > 0) {
    let choice = filters['duration'].split('_');
    filteredList = filterByDuration(
      list,
      parseInt(choice[0]),
      parseInt(choice[1]),
    );
    filteredList = filterByCategory(filteredList, filters['category']);
  } else if (filters['duration'].length > 0) {
    let choice = filters['duration'].split('_');
    filteredList = filterByDuration(
      list,
      parseInt(choice[0]),
      parseInt(choice[1]),
    );
  } else if (filters['category'].length > 0) {
    filteredList = filterByCategory(filteredList, filters['category']);
  } else {
    filteredList = list;
  }

  return filteredList;
}

//Implementation of localStorage API to save filters to local storage. This should get called everytime an onChange() happens in either of filter dropdowns
function saveFiltersToLocalStorage(filters) {
  // TODO: MODULE_FILTERS
  // 1. Store the filters as a String to localStorage
  const filtersJSON = JSON.stringify(filters);
  // Store the filters as a string in local storage with a unique key
  localStorage.setItem('filters', filtersJSON);
  return true;
}

//Implementation of localStorage API to get filters from local storage. This should get called whenever the DOM is loaded.
function getFiltersFromLocalStorage() {
  // TODO: MODULE_FILTERS
  // 1. Get the filters from localStorage and return String read as an object
  const filtersJSON = localStorage.getItem('filters');
  // Parse the JSON string back into an object or return an empty object if not found
  return filtersJSON ? JSON.parse(filtersJSON) : { duration: '', category: [] };
}

//Implementation of DOM manipulation to add the following filters to DOM :
// 1. Update duration filter with correct value
// 2. Update the category pills on the DOM

function generateFilterPillsAndUpdateDOM(filters) {
  document.getElementById('duration-select').value = filters.duration;
  filters['category'].forEach((key) => {
    let ele = document.createElement('div');
    ele.className = 'category-filter';
    ele.innerHTML = `<div>${key}</div>`;
    document.getElementById('category-list').appendChild(ele);
  });
}

export {
  getCityFromURL,
  fetchAdventures,
  addAdventureToDOM,
  showSkeletons,
  filterByDuration,
  filterByCategory,
  filterFunction,
  saveFiltersToLocalStorage,
  getFiltersFromLocalStorage,
  generateFilterPillsAndUpdateDOM,
};
