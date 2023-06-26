import config from "../conf/index.js";

async function init() {
  //Fetches list of all cities along with their images and description
  let cities = await fetchCities();
  //Updates the DOM with the cities
  if (cities) {
    cities.forEach((key) => {
      addCityToDOM(key.id, key.city, key.description, key.image);
    });
  }
}
//Implementation of fetch call
async function fetchCities() {
  // TODO: MODULE_CITIES
  // 1. Fetch cities using the Backend API and return the data
  try {
    const response = await fetch(`${config.backendEndpoint}/cities`); // Replace with the actual API endpoint URL
    if (!response.ok) {
      throw new Error("Failed to fetch cities");
    }
    const cities = await response.json();
    return cities;
  } catch (error) {
    // You can handle the error here, such as showing an error message to the user or retrying the request.
    // You can also return an empty array or null if desired, depending on your use case.
    return null;
  }
}

//Implementation of DOM manipulation to add cities
function addCityToDOM(id, city, description, image) {
  // TODO: MODULE_CITIES
  // 1. Populate the City details and insert those details into the DOM
  // Get a reference to the container element where the city cards will be inserted
  const container = document.getElementById("data"); // Replace 'cityContainer' with the actual ID of the container element

  // Create a new city card element
  const card = document.createElement("div");
  card.classList.add("tile");
  card.classList.add("col-lg-4"); // Add CSS class or classes to style the city card as desired
  card.classList.add("mb-4");
  card.classList.add("col-lg-4");

  // Create the content of the city card
  const cityName = document.createElement("h3");
  cityName.classList.add("tile-text");
  cityName.textContent = city;

  const cityDescription = document.createElement("p");
  cityDescription.classList.add("tile-desc");
  cityDescription.textContent = description;

  const cityImage = document.createElement("img");
  cityImage.src = image;
  cityImage.alt = city;

  const adventuresLink = document.createElement('a');
  adventuresLink.href = `http://52.66.126.251:8082/adventures/?city=${id}`;
  adventuresLink.id = id;
  // Append the content to the city card
 
  card.appendChild(cityDescription);
  card.appendChild(adventuresLink);
  adventuresLink.appendChild(cityImage)
  card.appendChild(cityName);
  // Set the city ID as a data attribute on the city card
  card.dataset.cityId = id;

  // Append the city card to the container element
  data.appendChild(card);
}

export { init, fetchCities, addCityToDOM };
