# QTrip – from-scratch build guide

This document describes how to rebuild the app from scratch without regressions. It is framework-agnostic and matches the current behavior.

## 1) Product overview

QTrip is a static frontend that runs **backend-independent** by default. It lists cities, shows adventures by city, and allows reservations using local mock data and localStorage. The UI follows Fluent-inspired design principles: neutral surfaces, subtle elevation, consistent spacing, and predictable interactions.

## 2) Core user flows

### Home → City → Adventures

1. User opens Home.
2. App loads cities from local mock data.
3. Cards show city name + image + short description.
4. Clicking a city routes to Adventures: `pages/adventures/?city=<id>`.

### Adventures → Detail

1. Adventures list loads from local mock data filtered by city.
2. User filters by duration and category.
3. Clicking an adventure routes to Detail: `detail/?adventure=<id>`.

### Adventure Detail → Reservation

1. Detail loads from local mock data by id.
2. Reservation panel shows availability and cost.
3. Form submission posts to `/reservations/new`.

### Reservations page

1. Loads reservations from localStorage.
2. Shows table with booking details + link to the adventure.
3. Empty state when no bookings exist.

## 3) System architecture

### Frontend (static)

- HTML pages:
  - `frontend/index.html` (home)
  - `frontend/pages/adventures/index.html`
  - `frontend/pages/adventures/detail/index.html`
  - `frontend/pages/adventures/reservations/index.html`
- JS modules (ESM):
  - `frontend/modules/api.js` – local-only data adapter
  - `frontend/modules/ui.js` – shared UI helpers (banner, skeleton, empty state, pill)
  - `frontend/modules/landing_page.js`
  - `frontend/modules/adventures_page.js`
  - `frontend/modules/adventure_details_page.js`
  - `frontend/modules/reservation_page.js`
  - `frontend/modules/mockData.js` – offline fallback dataset
- Config:
  - `frontend/conf/index.js` – API base URL

### Backend (optional)

The app is fully functional without a backend. A REST backend can be plugged in later if desired.

## 4) Data contracts

### City

```
{
  "id": "string",
  "city": "string",
  "description": "string",
  "image": "string"
}
```

### Adventure (list)

```
{
  "id": "string",
  "city": "string",
  "name": "string",
  "costPerHead": number,
  "duration": number,
  "category": "Cycling|Hillside|Beaches|Party",
  "image": "string"
}
```

### Adventure (detail)

```
{
  "id": "string",
  "name": "string",
  "subtitle": "string",
  "content": "string",
  "images": ["string"],
  "costPerHead": number,
  "available": boolean,
  "reserved": boolean
}
```

### Reservation

```
{
  "id": "string",
  "name": "string",
  "adventure": "string",
  "adventureName": "string",
  "person": number,
  "date": "YYYY-MM-DD",
  "price": number,
  "time": "ISO timestamp"
}
```

## 5) Resilience strategy

- All reads use local mock data in `modules/api.js`.
- Reservations are stored in localStorage.
- UI states:
  - Skeletons while loading
  - Banner indicating local data mode
  - Empty state when data is missing

## 6) Design system (tokens + components)

### Tokens

- Colors: `--surface`, `--card`, `--border`, `--accent`, `--accent-strong`.
- Radius: `--radius`, `--radius-sm`.
- Spacing: `--gap`, `--gap-lg`.
- Elevation: `--shadow`.

### Components

- Cards: use `card-surface`, `card-body`, `card-row`, `card-title`, `card-meta`.
- Pills: use `pill` + `pill-accent`.
- Banners: `info-banner` + tone modifiers.
- Skeletons: `card-skeleton` and `shimmer`.
- Empty states: `empty-card`.

## 7) Accessibility

- Use `:focus-visible` for outlines.
- Ensure labels for form inputs in reservation panel.
- Keep contrast ratios readable for text on cards.

## 8) Build & run

### Frontend

Static hosting only. No build step needed.

- Local: `npx serve frontend -l 3000`
- Open: `http://localhost:3000`

### Backend (optional)

- `cd backend && pnpm install && pnpm start`
- Only required if you later switch to API-driven mode.

## 9) QA checklist

- Offline: disable network and verify local mock data renders and skeletons clear.
- Filters: duration/category persist and clear correctly.
- Adventure detail: fallback data renders and avoids crashes when API fails.
- Reservations: empty state shows for no data; cached data shows offline.

## 10) Extension points

- Add new categories by updating filter options and mock dataset.
- Introduce analytics hooks at list/detail/reservation interactions.
- Add service worker later if full offline mode is required.
