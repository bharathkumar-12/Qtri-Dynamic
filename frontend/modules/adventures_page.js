import { DATA_MODE, getAdventures } from './api.js';
import {
  setStatusBanner,
  showCardSkeletons,
  renderEmptyState,
  createPill,
} from './ui.js';

//Implementation to extract city from query params
function getCityFromURL(search) {
  // TODO: MODULE_ADVENTURES
  // 1. Extract the city id from the URL's Query Param and return it
  const urlParams = new URLSearchParams(search);
  return urlParams.get('city');
}

//Implementation of fetch call with a paramterized input based on city
async function fetchAdventures(city) {
  // TODO: MODULE_ADVENTURES
  // 1. Fetch adventures using the Backend API and return the data
  if (DATA_MODE === 'local') {
    setStatusBanner('Local data mode: backend disabled.', 'warning');
  }
  return getAdventures(city);
}
//Implementation of DOM manipulation to add adventures for the given city from list of adventures
function addAdventureToDOM(adventures) {
  // TODO: MODULE_ADVENTURES
  // 1. Populate the Adventure Cards and insert those details into the DOM
  const adventureContainer = document.getElementById('data');
  if (adventureContainer) {
    adventureContainer.innerHTML = '';
  }
  if (!adventures || adventures.length === 0) {
    renderEmptyState('data', 'No adventures match your filters yet.');
    return;
  }
  adventures.forEach((adventure) => {
    // Create a card container
    const card = document.createElement('div');
    card.className = 'activity-card card-surface col-sm-6 col-md-3';
    // Create an anchor element for the link to adventure details
    const link = document.createElement('a');
    link.href = `detail/?adventure=${adventure.id}`;
    link.id = `${adventure.id}`;
    // Create the category tag element
    const categoryTag = document.createElement('div');
    categoryTag.classList.add('card-tag');
    categoryTag.textContent = adventure.category;

    // Create the image element
    const image = document.createElement('img');
    image.src = adventure.image;
    image.alt = adventure.name;

    const media = document.createElement('div');
    media.classList.add('card-media');
    media.appendChild(image);

    // Create the adventure details elements
    const adventureDetails = document.createElement('div');
    adventureDetails.classList.add('adventure-details');
    adventureDetails.classList.add('card-body');

    const row = document.createElement('div');
    row.classList.add('card-row');

    const name = document.createElement('div');
    name.classList.add('card-title');
    name.textContent = adventure.name;

    const costPerHead = document.createElement('div');
    costPerHead.classList.add('card-meta');
    costPerHead.textContent = `₹${adventure.costPerHead}`;

    const duration = document.createElement('div');
    duration.classList.add('card-meta');
    duration.textContent = `Duration: ${adventure.duration}h`;

    const pill = createPill(adventure.category, 'accent');

    // Append elements to the card container
    row.appendChild(name);
    row.appendChild(costPerHead);
    adventureDetails.appendChild(row);
    adventureDetails.appendChild(duration);
    adventureDetails.appendChild(pill);

    link.appendChild(categoryTag);
    link.appendChild(media);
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

  let filteredList = list;

  // Apply duration filter if present
  if (filters['duration'] && filters['duration'].length > 0) {
    let choice = filters['duration'].split('_');
    filteredList = filterByDuration(
      filteredList,
      parseInt(choice[0]),
      parseInt(choice[1]),
    );
  }

  // Apply category filter if present
  if (filters['category'] && filters['category'].length > 0) {
    filteredList = filterByCategory(filteredList, filters['category']);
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

function generateFilterPillsAndUpdateDOM(filters, onRemove = null) {
  document.getElementById('duration-select').value = filters.duration;
  const categoryList = document.getElementById('category-list');
  if (!categoryList) return;
  categoryList.textContent = '';
  filters.category.forEach((category) => {
    const pill = createPill(
      category,
      'accent',
      onRemove ? () => onRemove(category) : null,
    );
    categoryList.appendChild(pill);
  });
}

export {
  getCityFromURL,
  fetchAdventures,
  addAdventureToDOM,
  showCardSkeletons,
  filterByDuration,
  filterByCategory,
  filterFunction,
  saveFiltersToLocalStorage,
  getFiltersFromLocalStorage,
  generateFilterPillsAndUpdateDOM,
};
