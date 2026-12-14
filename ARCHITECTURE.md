# Architecture

QTrip is a static site: HTML shells, one stylesheet and ES modules that the browser loads directly. There is no bundler, transpiler or runtime dependency. This file describes how the pieces fit, the rules the booking logic enforces, and what it would take to replace the browser-only data layer with a server.

## Layers

```
HTML shell ──► main.js ──► <page>.js ──► api.js ──► store.js ──► localStorage
                              │             │
                              │             └─► booking.js, catalog.js   (rules and data)
                              └─► components.js, ui.js, layout.js, dom.js, icons.js   (view helpers)
```

- **HTML shells** (`index.html`, `pages/adventures/index.html`, `.../detail/index.html`, `.../reservations/index.html`) contain a header slot, `<main id="app">`, a footer slot and one `<script type="module" src=".../main.js">`. `<body data-page="home|adventures|detail|trips" data-root="../../">` tells the script which page it is and how to build links, so the site works under any base path.
- **`main.js`** dynamically imports the module for `data-page` and calls its `init()`. If the module graph itself fails to load, a plain-text message replaces the empty page; errors while rendering are caught inside each page and shown as an error state.
- **Page modules** read the URL, call `api.js`, and render with the `h()` builder in `dom.js`. They never touch `localStorage`, the catalogue or the booking rules directly.
- **`api.js`** is the only thing pages talk to. Every method is `async` even though the current implementation answers immediately, so that adding latency or a network call changes no page code.
- **`booking.js`, `filters.js`, `format.js`, `ics.js`** are pure functions of their arguments (the clock is passed in), which is why they are covered by unit tests without a browser.
- **`store.js`** owns persistence. It validates everything it reads, falls back to memory if storage is blocked, and notifies subscribers, including when another tab writes (via the `storage` event).

### Rendering and safety

Pages build elements with `createElement` and text nodes. The two `innerHTML` assignments (icons, logo) take hard-coded SVG strings. Anything a user typed, or that came out of storage or the URL, is inserted as text. Combined with the CSP below, a booking named `<img src=x onerror=...>` is just a name.

Every page ships this policy as a `<meta>` tag:

```
default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:;
font-src 'self'; connect-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'
```

That means no inline scripts or styles: anything dynamic uses classes, CSSOM or attributes. If you add a backend on another origin, add it to `connect-src` and nothing else. A `<meta>` CSP cannot set `frame-ancestors`; send that as an HTTP header when you deploy.

### Illustrations

`scenes.js` draws each picture as an SVG string from a seeded random generator (`rng.js`: FNV-1a hash into mulberry32). The same `{kind, seed, variant}` always yields the same image, so cards, galleries and trip rows agree. Results are cached as `data:` URIs. An adventure's palette rotation is derived from its id, so a grid mixes sunrise, midday and dusk. Replacing these with real photos means changing `adventureImage` and `cityScene` call sites in `components.js`.

## Data contracts

### City (`catalog.js`)

```js
{ id: 'goa', city: 'Goa', region: 'West coast', tagline: '…', motifs: ['palm', 'church'], snow?: true }
```

`api.getCities()` adds `count`, `fromPrice` and `categories`.

### Adventure (`catalog.js`)

```js
{
  id: 'goa-cycle-01',            // stable; used in URLs and bookings
  city: 'goa',
  name: 'Old Goa Cycle Trail',
  category: 'Beaches' | 'Hillside' | 'Cycling' | 'Party',   // display labels: Waterside, Hillside, Cycling, After dark
  duration: 2,                   // hours
  costPerHead: 900,              // INR
  difficulty: 'Easy' | 'Moderate' | 'Challenging',
  maxGroup: 10,
  start: '07:00',                // local time at the venue
  subtitle, about, highlights: [3 strings], meeting
}
```

The ids are unchanged from the original project, so old links and old stored bookings still resolve.

### Booking (`store.js`)

```js
{
  id: 'QT-7UG6NW',
  adventureId, adventureName, city,
  name,                          // as entered, whitespace normalised, 2 to 60 characters
  date: '2026-12-27',            // local calendar date
  start: '07:00',
  guests, pricePerHead, total,   // total = pricePerHead × guests, computed server-side in a real system
  status: 'confirmed' | 'cancelled',
  createdAt, cancelledAt?        // ISO timestamps
}
```

### Storage

| Key | Value |
| --- | --- |
| `qtrip.bookings.v1` | `Booking[]`, newest first, at most 200 |
| `qtrip.saved.v1` | `string[]` of adventure ids, at most 200 |
| `mock-reservations` | legacy `{id, name, date, person, price, adventure, time}[]`; read once by `migrateLegacyBooking`, then deleted |

The `.v1` suffix is the migration hook: a future shape change reads `v1`, writes `v2`, and removes `v1`.

## Rules (all in `booking.js`)

| Rule | Value |
| --- | --- |
| Bookable dates | from tomorrow to 120 days ahead; same-day booking is not offered |
| Group size | 1 to 12, and no more than the places left on that date |
| Name | 2 to 60 characters after trimming and collapsing whitespace |
| Availability | `maxGroup − baselineTaken(adventure, date) − your own confirmed guests on that date` |
| `baselineTaken` | deterministic hash of adventure id and date; weekends fill faster; some dates are sold out. **Simulated.** |
| Cancellation | allowed while at least 24 hours remain before the start (`start` on `date`, local time); cancelled bookings free their places |
| Phase | `cancelled`; otherwise `past` once the trip's date is before today, else `upcoming` (a trip stays upcoming until the day is over) |
| Reference | `QT-` plus six characters from an alphabet without look-alikes |

`validateBooking` returns `{ ok: true, value }` or `{ ok: false, errors: { name?, date?, guests? } }` with one message per field, which the form maps onto `aria-invalid` and the error paragraph linked by `aria-describedby`.

Times are local and floating, with no time zone attached. That is right for a single-country product but would need an IANA zone per city for a global one. The `.ics` export mirrors this: it writes floating `DTSTART`/`DTEND` and a `VALARM` twelve hours before.

## URL state

| Page | Query |
| --- | --- |
| Home | `q` (city search) |
| Adventures | `city`, `category` (repeatable), `duration` (`_2`, `3_4`, `5_`), `sort` |
| Detail | `adventure` |
| Trips | `tab` (`past` or `saved`; absent means upcoming) |

`parseFilters` validates every value against the catalogue, so `?city=atlantis` is ignored and the page says so instead of showing nothing. Filter changes use `replaceState`, so they do not fill the back stack.

## Plugging in a backend

Replace the bodies in `api.js`; the signatures stay. A REST mapping that fits the existing shapes:

| `api` method | Endpoint | Notes |
| --- | --- | --- |
| `getCities()` | `GET /cities` | include `count`, `fromPrice`, `categories` or compute client-side |
| `getCity(id)` | `GET /cities/:id` | |
| `getAdventures()` | `GET /adventures` | add `?city=&category=` when the list outgrows one response |
| `getAdventure(id)` | `GET /adventures/:id` | 404 → `null` |
| `getAvailability(id, date)` | `GET /adventures/:id/availability?date=` | `{ bookable, spots }` |
| `getNextAvailable(id, from, n)` | `GET /adventures/:id/availability?from=&limit=` | `[{ date, spots }]` |
| `createBooking(input)` | `POST /bookings` | 201 with the booking, or 422 with `{ errors: { name?, date?, guests? } }` |
| `listBookings()` | `GET /bookings` | for the signed-in user |
| `cancelBooking(id)` | `POST /bookings/:id/cancel` | 409 if inside the 24-hour window |
| `clearBookings()` | no equivalent | drop it, or make it "delete my data" |
| `listSaved()` / `toggleSaved(id)` | `GET /me/saved`, `PUT`/`DELETE /me/saved/:id` | |

What changes when a server exists, because the browser cannot enforce it:

- **Authentication.** Bookings need an owner. Today `name` is just a label.
- **Availability is a race.** Two people can pick the last place; the server must check and decrement atomically and answer `409` with fresh suggestions. The form already shows field errors from a rejected `createBooking`, so wire that response into the same `errors` shape.
- **Price and rules are the server's.** Recompute `total` and re-check the date window, group size and cancellation cutoff on the server; treat the client's values as hints.
- **`store.js` shrinks** to saved items and a cache; remove `baselineTaken`, which exists only to make a demo feel populated.
- **Payment, email confirmation and refunds** do not exist here and are out of scope for this repository.

The original Express + lowdb service in `backend/` is not wired to any of this. It predates the data model above (it flips an adventure's `reserved` flag globally, so one booking blocks it for everyone), so treat it as reference, not a starting point.

## Tests

`tests/*.test.js` run under Vitest in Node (`TZ=Asia/Kolkata` is set in `vitest.config.js` so date assertions are stable). They cover the catalogue's integrity (three adventures per city, unique ids, valid fields), formatting, booking rules including the cancellation boundary, filter parsing and sorting, calendar output, and the store and api together (corrupt data, failed writes, legacy migration). DOM code is intentionally thin and is exercised in a browser rather than through jsdom.
