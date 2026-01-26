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

//Implementation of fetch call to fetch all reservations
async function fetchReservations() {
  // TODO: MODULE_RESERVATIONS
  // 1. Fetch Reservations by invoking the REST API and return them
  const { data, fromCache, error } = await fetchWithResilience(
    `${config.backendEndpoint}/reservations/`,
    { cacheKey: 'reservations', fallback: [] },
  );

  if (error) {
    setStatusBanner(
      fromCache
        ? 'Offline: showing cached reservations.'
        : "Couldn't load reservations right now.",
      'warning',
    );
  } else {
    setStatusBanner(null);
  }

  return data;

  // Place holder for functionality to work in the Stubs
}

function formatDate(dateString) {
  const date = new Date(dateString);
  const day = date.getDate();
  const month = date.getMonth() + 1; // Months are zero-based
  const year = date.getFullYear();

  return `${day}/${month}/${year}`;
}

// Function to format the booking time as "D Month YYYY, h:mm:ss pm"
function formatBookingTime(timeString) {
  // const timeParts = timeString.split(' at ');
  // const datePart = formatDate(timeParts[0]);
  const time = new Date(timeString);
  const options = {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: 'numeric',
    minute: 'numeric',
    second: 'numeric',
  };

  const timePart = time.toLocaleDateString('en-IN', options);
  const timeParts = timePart.split(' at').join(',');
  return `${timeParts}`;
}

//Function to add reservations to the table. Also; in case of no reservations, display the no-reservation-banner, else hide it.
function addReservationToTable(reservations) {
  // TODO: MODULE_RESERVATIONS
  // 1. Add the Reservations to the HTML DOM so that they show up in the table
  const tableBody = document.getElementById('reservation-table');
  const banner = document.getElementById('no-reservation-banner');
  const table = document.getElementById('reservation-table-parent');
  console.log(reservations);
  if (reservations && reservations.length > 0) {
    banner.style.display = 'none';
    table.style.display = 'block';
    reservations.forEach((item) => {
      const row = document.createElement('tr');
      row.innerHTML = `
          <td>${item.id}</td>
          <td>${item.name}</td>
          <td>${item.adventureName}</td>
          <td>${item.person}</td>
          <td>${formatDate(item.date)}</td>
          <td>${item.price}</td>
          <td>${formatBookingTime(item.time)}</td>
          <td><div id='${item.id}'><a href='../detail/?adventure=${item.adventure}'  class="btn ">
          Visit now </a></div></td>
      `;
      tableBody.appendChild(row);
    });
  } else {
    table.style.display = 'none';
    banner.style.display = 'block';
  }

  //Conditionally render the no-reservation-banner and reservation-table-parent

  /*
    Iterating over reservations, adding it to table (into div with class "reservation-table") and link it correctly to respective adventure
    The last column of the table should have a "Visit Adventure" button with id=<reservation-id>, class=reservation-visit-button and should link to respective adventure page

    Note:
    1. The date of adventure booking should appear in the format D/MM/YYYY (en-IN format) Example:  4/11/2020 denotes 4th November, 2020
    2. The booking time should appear in a format like 4 November 2020, 9:32:31 pm
  */
}

export { fetchReservations, addReservationToTable };
