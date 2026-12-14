// One entry point for every page. Each page module is loaded only where it is used.

const pages = {
  home: () => import('./landing_page.js'),
  adventures: () => import('./adventures_page.js'),
  detail: () => import('./adventure_details_page.js'),
  trips: () => import('./reservation_page.js'),
};

const load = pages[document.body.dataset.page];
if (load) {
  load()
    .then((page) => page.init())
    .catch(() => {
      // The module graph itself failed to load (offline, stale cache): say so in plain text.
      const app = document.getElementById('app');
      if (app) app.textContent = 'This page could not load. Check your connection and reload.';
    });
}
