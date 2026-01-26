import { DATA_MODE, getAdventureDetail, createReservation } from './api.js';
import { setStatusBanner, renderEmptyState, showCardSkeletons } from './ui.js';

function showDetailSkeleton() {
  showCardSkeletons('photo-gallery', 1, 'col-12');
}

function renderError(message) {
  renderEmptyState('data', message);
}
//Implementation to extract adventure ID from query params
const search = window.location.search;
function getAdventureIdFromURL(search) {
  // TODO: MODULE_ADVENTURE_DETAILS
  // 1. Get the Adventure Id from the URL
  // Check if the URL contains the search string parameter
  const urlParams = new URLSearchParams(search);
  const adventureId = urlParams.get('adventure');
  // Check if adventureId exists and is a non-empty string
  if (
    adventureId &&
    typeof adventureId === 'string' &&
    adventureId.trim() !== ''
  ) {
    return adventureId.trim();
  }

  // If the adventure ID is not found in the URL or is invalid, you can handle the error accordingly.
  // For simplicity, we'll return null to indicate an error in this example.
  return null;
}

//Implementation of fetch call with a paramterized input based on adventure ID
async function fetchAdventureDetails(adventureId) {
  // TODO: MODULE_ADVENTURE_DETAILS
  if (DATA_MODE === 'local') {
    setStatusBanner('Local data mode: backend disabled.', 'warning');
  }
  return getAdventureDetail(adventureId);
}

//Implementation of DOM manipulation to add adventure details to DOM
function addAdventureDetailsToDOM(adventure) {
  // TODO: MODULE_ADVENTURE_DETAILS
  // 1. Add the details of the adventure to the HTML DOM
  if (!adventure) {
    renderError("We couldn't load this adventure. Please try again later.");
    return;
  }
  const adventureNameElement = document.getElementById('adventure-name');
  const adventureSubtitleElement =
    document.getElementById('adventure-subtitle');
  const photoGalleryElement = document.getElementById('photo-gallery');
  const adventureContentElement = document.getElementById('adventure-content');

  adventureNameElement.textContent = adventure.name;
  adventureSubtitleElement.textContent = adventure.subtitle;
  adventureContentElement.textContent = adventure.content;

  // Clear the photo gallery before adding new images
  photoGalleryElement.innerHTML = '';

  // Insert images into the photo gallery using Bootstrap's carousel component
  if (adventure.images && Array.isArray(adventure.images)) {
    adventure.images.forEach((image, index) => {
      const carouselItemDiv = document.createElement('div');
      carouselItemDiv.classList.add('carousel-item');
      if (index === 0) {
        carouselItemDiv.classList.add('active');
      }

      const imageElement = document.createElement('img');
      imageElement.classList.add('d-block', 'w-100', 'activity-card-image');
      imageElement.setAttribute('src', image);
      imageElement.setAttribute('alt', `Image ${index + 1}`);

      carouselItemDiv.appendChild(imageElement);
      photoGalleryElement.appendChild(carouselItemDiv);
    });
  }
}

//Implementation of bootstrap gallery component
function addBootstrapPhotoGallery(images) {
  // TODO: MODULE_ADVENTURE_DETAILS
  // 1. Add the bootstrap carousel to show the Adventure images
  const photoGalleryElement = document.getElementById('photo-gallery');
  photoGalleryElement.innerHTML = ''; // Clear the photo gallery before adding new images

  const carouselElement = document.createElement('div');
  carouselElement.classList.add('carousel', 'slide');
  carouselElement.setAttribute('data-bs-ride', 'carousel');

  const carouselInner = document.createElement('div');
  carouselInner.classList.add('carousel-inner');

  images.forEach((image, index) => {
    const carouselItemDiv = document.createElement('div');
    carouselItemDiv.classList.add('carousel-item');
    if (index === 0) {
      carouselItemDiv.classList.add('active');
    }

    const imageElement = document.createElement('img');
    imageElement.classList.add('d-block', 'w-100', 'activity-card-image');
    imageElement.setAttribute('src', image);
    imageElement.setAttribute('alt', `Image ${index + 1}`);

    carouselItemDiv.appendChild(imageElement);
    carouselInner.appendChild(carouselItemDiv);
  });

  carouselElement.appendChild(carouselInner);
  photoGalleryElement.appendChild(carouselElement);

  const prevButton = document.createElement('button');
  prevButton.classList.add('carousel-control-prev');
  prevButton.setAttribute('type', 'button');
  prevButton.setAttribute('data-bs-target', '#photo-gallery');
  prevButton.setAttribute('data-bs-slide', 'prev');

  const prevIcon = document.createElement('span');
  prevIcon.classList.add('carousel-control-prev-icon');
  prevIcon.setAttribute('aria-hidden', 'true');

  const prevLabel = document.createElement('span');
  prevLabel.classList.add('visually-hidden');
  prevLabel.textContent = 'Previous';

  prevButton.appendChild(prevIcon);
  prevButton.appendChild(prevLabel);
  photoGalleryElement.appendChild(prevButton);

  const nextButton = document.createElement('button');
  nextButton.classList.add('carousel-control-next');
  nextButton.setAttribute('type', 'button');
  nextButton.setAttribute('data-bs-target', '#photo-gallery');
  nextButton.setAttribute('data-bs-slide', 'next');

  const nextIcon = document.createElement('span');
  nextIcon.classList.add('carousel-control-next-icon');
  nextIcon.setAttribute('aria-hidden', 'true');

  const nextLabel = document.createElement('span');
  nextLabel.classList.add('visually-hidden');
  nextLabel.textContent = 'Next';

  nextButton.appendChild(nextIcon);
  nextButton.appendChild(nextLabel);
  photoGalleryElement.appendChild(nextButton);
}

//Implementation of conditional rendering of DOM based on availability
function conditionalRenderingOfReservationPanel(adventure) {
  // TODO: MODULE_RESERVATIONS
  // 1. If the adventure is already reserved, display the sold-out message.
  const isAvailable = adventure.available;
  const costPerHead = adventure.costPerHead;

  const soldOutPanel = document.getElementById('reservation-panel-sold-out');
  const availablePanel = document.getElementById('reservation-panel-available');
  const costPerHeadElement = document.getElementById('reservation-person-cost');

  if (isAvailable) {
    soldOutPanel.style.display = 'none'; // Hide the sold-out panel
    availablePanel.style.display = 'block'; // Show the available panel
    costPerHeadElement.textContent = costPerHead; // Update the cost per head
  } else {
    soldOutPanel.style.display = 'block'; // Show the sold-out panel
    availablePanel.style.display = 'none'; // Hide the available panel
  }
}

//Implementation of reservation cost calculation based on persons
function calculateReservationCostAndUpdateDOM(adventure, persons) {
  // TODO: MODULE_RESERVATIONS
  // 1. Calculate the cost based on number of persons and update the reservation-cost field
  const costPerHead = adventure.costPerHead;
  const totalCost = costPerHead * persons;
  const reservationCostElement = document.getElementById('reservation-cost');
  reservationCostElement.textContent = `${totalCost}`;
}

//Implementation of reservation form submission
function captureFormSubmit(adventure) {
  // TODO: MODULE_RESERVATIONS
  // 1. Capture the query details and make a POST API call using fetch() to make the reservation
  // 2. If the reservation is successful, show an alert with "Success!" and refresh the page. If the reservation fails, just show an alert with "Failed!".
  // TODO: MODULE_RESERVATIONS
  const reservationForm = document.getElementById('myForm');

  reservationForm.addEventListener('submit', async (event) => {
    event.preventDefault();

    const formData = new FormData(reservationForm);
    const name = formData.get('name');
    const date = formData.get('date');
    const person = formData.get('person');

    const reservationData = {
      name,
      date,
      person,
      adventure: adventure.id, // Assuming adventure has an 'id' property
    };

    const result = await createReservation(reservationData);
    if (result.ok) {
      alert('Success!');
      window.location.reload();
    } else {
      alert('Failed!');
    }
  });
}

//Implementation of success banner after reservation
function showBannerIfAlreadyReserved(adventure) {
  const banner = document.getElementById('reserved-banner');
  if (adventure.reserved == true) {
    banner.style.display = 'block';
  } else {
    banner.style.display = 'none';
  }
  // TODO: MODULE_RESERVATIONS
  // 1. If user has already reserved this adventure, show the reserved-banner, else don't
}

export {
  getAdventureIdFromURL,
  fetchAdventureDetails,
  addAdventureDetailsToDOM,
  addBootstrapPhotoGallery,
  conditionalRenderingOfReservationPanel,
  captureFormSubmit,
  calculateReservationCostAndUpdateDOM,
  showBannerIfAlreadyReserved,
  showDetailSkeleton,
};
