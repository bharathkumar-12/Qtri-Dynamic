# QTrip

Browse day adventures across 20 Indian cities, check what is actually free on a date, book it, and manage your trips afterwards. Vanilla JavaScript (ES modules), no framework, no build step, no runtime dependencies.

QTrip started as a coding-bootcamp template (Bootstrap pages talking to an Express/lowdb backend). This version rebuilds the front end as a small but complete booking product, and runs entirely in the browser so it can be hosted anywhere static files can.

| Home | Adventures |
| --- | --- |
| ![Home](docs/screenshots/home.png) | ![Adventures with filters](docs/screenshots/adventures.png) |

| Adventure and booking | Availability |
| --- | --- |
| ![Adventure detail with the booking card](docs/screenshots/adventure-detail.png) | ![A fully booked date with nearby suggestions](docs/screenshots/availability.png) |

| Confirmation | My trips |
| --- | --- |
| ![Booking confirmation](docs/screenshots/confirmation.png) | ![My trips](docs/screenshots/my-trips.png) |

| Mobile home | Mobile adventure |
| --- | --- |
| ![Home on a phone](docs/screenshots/mobile-home.png) | ![Adventure on a phone](docs/screenshots/mobile-detail.png) |

## What you can do

- **Find something**: search cities as you type (`?q=` keeps it linkable), start from a mood (Waterside, Hillside, Cycling, After dark), or filter the full list by city, type and length and sort it by price or duration. Filters live in the URL, so any view can be bookmarked or shared.
- **Check availability per date**: every adventure shows how many places are left on the chosen date. A full date says so and offers the nearest dates with room. Places you book yourself are taken off that date.
- **Book**: pick a date within the next 120 days, a group size (1 to 12, capped by the places left) and a name. The form validates field by field, puts focus on the first problem, and shows the total as you change things.
- **Confirm and keep**: you get a reference (`QT-XXXXXX`) and an `.ics` calendar file with a reminder the evening before.
- **Manage trips**: *Upcoming*, *Past and cancelled* and *Saved* tabs. Cancel with a confirmation dialog until 24 hours before the start, after which the UI says free cancellation has ended and refuses the request in the data layer too.
- **Save for later**: heart any adventure, from the list or the detail page.

Everything is keyboard-usable and has loading, empty, error and success states. Motion is limited to small hover and toast transitions and is switched off under `prefers-reduced-motion`.

## Things to know before you rely on it

- **It is a demo.** No payment is taken and nothing leaves your browser. Bookings and saved items live in `localStorage` on this device only.
- **Availability for other travellers is simulated.** It is a deterministic function of the adventure and the date (weekends fill up faster), so the same date always shows the same answer. Only your own bookings are real.
- **The catalogue is illustrative sample data.** The 20 cities and 60 adventures are written for this project; operators, prices and meeting points are not real offers.
- **Illustrations are generated.** The pictures are SVG scenes drawn by `frontend/modules/scenes.js`, seeded by adventure id, so nothing is hot-linked from a stock-photo site.
- **`backend/` is legacy.** The Express + lowdb server from the original template is kept for reference but the front end does not use it. Its manifest was pruned to the six packages `server.js` imports (it also listed TypeScript, Babel and Testing Library, which it never used) and it still starts with `cd backend && npm ci && npm start`.

## Stack

- HTML, CSS and ES modules served as-is. One stylesheet (`frontend/css/styles.css`), no preprocessor.
- Fonts are vendored in `frontend/fonts/` (Fraunces and Figtree, SIL Open Font License). No third-party requests at runtime.
- A strict Content Security Policy on every page: scripts, styles, images, fonts and connections are `'self'` only (plus `data:` images for the generated scenes). There are no inline scripts or styles, and pages build their DOM with `createElement` and text nodes. `innerHTML` appears only twice, for hard-coded SVG markup (the icon set and the logo), so text typed by a user or read from storage cannot become markup.
- [Vitest](https://vitest.dev) for unit tests (dev dependency only).

**Why Bootstrap is gone.** The original used Bootstrap 5 from a CDN, but only for the grid, navbar and a couple of form classes. Replacing that with about 2,000 lines of purpose-written CSS removed a third-party request and the need for `unsafe-inline` styles, and let the design stop looking like a template. This is a deliberate departure from the original stack; if you would rather keep Bootstrap, the markup classes are all in `frontend/modules/` and `styles.css`.

## Run it

You need Node 20 or newer only for the tests and for the convenience server. The app itself is static files.

```bash
npm install        # dev dependencies (Vitest, jsdom), only needed for tests
npm start          # serves frontend/ on http://localhost:3000
```

Any static server works, for example `python3 -m http.server 3000 --directory frontend`. Open `index.html`'s URL; the pages use relative paths, so it also works from a sub-path such as GitHub Pages.

```bash
npm test           # 71 unit tests
```

## Project layout

```
frontend/
  index.html, pages/adventures/...   HTML shells (one per page, no inline script)
  css/styles.css                     all styles
  fonts/                             vendored variable fonts
  modules/
    main.js                          loads the module for the current page
    api.js                           the async data seam pages talk to
    catalog.js                       cities, adventures, categories (data)
    booking.js                       rules: dates, availability, price, validation, cancellation
    store.js                         localStorage persistence with validation and migration
    filters.js                       list filtering, sorting, URL state
    format.js, ics.js, rng.js        dates and money, calendar files, seeded random
    scenes.js                        SVG illustration generator
    dom.js, icons.js, ui.js          element builder, icons, toasts and dialogs
    layout.js, components.js         header and footer, cards
    landing_page.js, adventures_page.js,
    adventure_details_page.js, reservation_page.js   the four pages
tests/                               Vitest unit tests for the logic modules
backend/                             legacy template server, unused
ARCHITECTURE.md                      data contracts, rules, and how to plug in a backend
```

## Data and storage

| Key | Contents |
| --- | --- |
| `qtrip.bookings.v1` | array of bookings |
| `qtrip.saved.v1` | array of saved adventure ids |
| `mock-reservations` | written by the previous version; migrated on first load, then removed |

Everything read from storage is treated as untrusted (it may be stale or hand-edited): each booking is rebuilt field by field and anything that does not check out is dropped. If storage is blocked, the app keeps working in memory and shows a notice that trips will not survive a reload.

## Testing

`npm test` covers the logic that is easy to get subtly wrong: date parsing and formatting in India's `en-IN` locale, availability and the 120-day window, validation, the 24-hour cancellation rule, filter parsing from untrusted URLs, `.ics` escaping and line folding, and the store (corrupt data, failed writes, legacy migration).

The pages themselves were checked in Chromium with a Playwright script (search, filters, URL state, saving, availability and suggestions, booking, validation, calendar download, trips, cancellation, clear-all, legacy migration, cross-tab sync, blocked storage, a script-injection attempt in the name field, no console errors, no external requests) and with axe-core on every page and state at desktop and 390px widths. That script is not in the repository, and only Chromium was tried.

## Connecting a real backend

The pages only ever call `frontend/modules/api.js`, and its methods are already `async`. [ARCHITECTURE.md](ARCHITECTURE.md) lists each method with the REST endpoint it would map to and what a server would have to enforce (availability, cancellation window, authentication) that the browser cannot.
