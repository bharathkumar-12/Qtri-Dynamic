# QTrip (Fluent-inspired refresh)

## Overview

QTrip is a travel discovery SPA (vanilla JS + Bootstrap) refreshed with Microsoft Fluent UI cues. The focus is clean, content-first layouts, neutral surfaces with purposeful accent color, and consistent spacing/typography.

## Design principles

- Fluent-inspired: light surfaces, soft elevation, accent blue for primary actions.
- Content first: card grids, clear hierarchy, balanced whitespace, responsive behavior.
- Accessibility: focus-visible outlines, keyboard-friendly nav/filters, readable contrast.

## Resilience & offline behavior

- The app now runs in **backend-independent local mode** by default.
- All data is served from `frontend/modules/api.js` using:
  - Mock datasets (20 cities, 60 adventures)
  - LocalStorage for reservations
  - Inline status banner indicating local mode
- Status UI:
  - Banner communicates connectivity issues and when cached/fallback data is shown.
  - Skeleton loaders render before data resolves; empty states render when no results.
- Reservations:
  - If loading fails, the table hides and the friendly banner remains; cached reservations are shown if present.

## Project structure (frontend)

- `css/styles.css` — design tokens, layout, components, skeletons, banners.
- `modules/api.js` — resilient fetch wrapper (cache, timeout, fallback).
- `modules/*` — page-specific logic (landing, adventures, detail, reservations).
- `pages/*` — HTML shells that wire modules plus status/skeleton placeholders.

## Setup & run

- Frontend: serve `frontend/` statically (e.g., `npx serve frontend`) then open `index.html`.
- Backend: optional. The app works without any backend.

## Deployment

- Static hosting (frontend): build step is unnecessary; deploy the `frontend/` folder to any static host (GitHub Pages, Netlify, Vercel, S3). Ensure `frontend/conf/index.js` points to the live backend URL.
- Backend: run `pnpm install && pnpm start` on your server/VM. Keep port 8082 (or your chosen port) open; behind a proxy, forward `/` to the Node server. Use `pm2` or a systemd unit to keep it alive in production.
- Local end-to-end check: run backend locally, then `npx serve frontend -l 3000` and browse `http://localhost:3000`. Verify status banners appear when you stop the backend (cached/fallback data should still render where available).

## Fallback/offline usage

- No network: cached data (if present) is displayed; otherwise minimal fallback data shows with an offline banner.
- Freshness: caches expire after 5 minutes; reload when back online to refresh.
- Reservations: on POST failure the UI surfaces a clear failure message and preserves form inputs for retry.

## Testing

- Frontend tests: `cd frontend/__tests__ && pnpm install && pnpm test`.
- Manual: verify home/adventures/detail/reservations pages with network throttling/offline to confirm banners, skeletons, and fallbacks.

---

## Maintenance

Last maintenance update: <!--LAST_UPDATED-->2026-07-02<!--/LAST_UPDATED-->
<!-- changelog:2026-07-15 -->
<!-- Maintenance pass: 2026-07-15 -->
