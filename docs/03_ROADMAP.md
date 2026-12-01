# Project Roadmap & Implementation Syllabus

> Tick `[x]` when done. Add new items where they belong. Current focus and "where we stopped" live in `00_HANDOFF.md`.

## Phase 1: Local Infrastructure & Database

- [x] Set up project structure and `.gitignore`
- [x] Configure `.env.example` and `docker-compose.yml` (MySQL 8.4 + named volume, API, frontend, Grafana)
- [x] Initialize database schema via SQL scripts (`db/init-sql/`)
- [x] Verify local database connectivity (`GET /api/v1/health` pings MySQL)

## Phase 2: Backend Development (API & Auth)

- [x] Initialize server skeleton and route handling (Express 5, `/api/v1`)
- [x] Implement JWT authentication
- [ ] **Password hashing (bcrypt)** — passwords are currently stored in plain text
- [x] Build CRUD REST endpoints for lists and checklist items
- [x] Add privacy middleware (private lists hidden; edit/delete owner-only via `utils/access.js`)
- [x] Structured logging (winston, request id) and central error handler

## Phase 3: Frontend Development & UI

- [x] Initialize client application framework (React 19 + Vite + TS)
- [x] Build public discovery feed with category filters, search and "Load more"
- [x] Create interactive list view (item toggles, completion state)
- [x] Build list creation and editor interface
- [x] Design user profile and personal dashboard
- [x] Public user page (`/users/:id`)
- [x] i18n (English / Hebrew with RTL), theme, toasts, skeleton loaders
- [x] Style-picker restyle, part 1: sidebar nav, feed as table rows, filled-pill search + Ctrl K, soft-tint secondary buttons, segmented category filter
- [ ] Style-picker restyle, part 2: pick a "look" (palette + font + corner radius) and drop the gradients/glow/glass that remain on other pages

## Phase 4: Social Interactions & Growth

- [x] Implement liking and commenting mechanisms
- [x] Implement "Clone/Fork List" functionality
- [ ] Seed database with initial high-quality checklists (cold start) — only dev test data exists today
- [ ] Prepare deployment scripts for cloud staging

## Phase 5: Backend Gaps (frontend already calls these)

- [x] `PUT /users/me` — edit username / email
- [x] `GET /users/:id/lists` — a user's public lists
- [x] `GET /users/me/likes` — lists I liked
- [x] `?sort=popular|newest` on `GET /lists`
- [x] `lists.description` column + API support (+ migration for existing volumes)
- [x] `completed_count` in `GET /lists/my-lists`

## Phase 6: Quality & Hardening

- [ ] Backend test suite (e.g. vitest + supertest): auth, ownership 403s, fork, cascades
- [x] Stop returning email from public `GET /users/:id`
- [ ] Un-ignore `.env.example` so clones get the template
- [ ] Input validation on request bodies (lengths, types) — done for description, profile update and `sort`; still missing on register, list title/category, items, comments
- [ ] Cap `limit` on `GET /lists` (today any value is accepted, e.g. `limit=100000`)
- [ ] Migrations: `db/migrations/` exists but is run by hand; consider a small runner or a `schema_version` table
- [x] Frontend unit tests (vitest) for services, pagination, i18n format
- [x] Grafana dashboards (overview, aggregations, architecture map)

## Phase 7: Android app (`android/`)

- [x] Native Kotlin + Jetpack Compose app on the same API: feed, list detail (items, likes, fork, comments), create/edit, auth, profile, user page, settings (EN/HE + RTL, theme)
- [ ] Check it by hand on an emulator (EN + HE, light + dark) against the Docker backend
- [ ] HTTPS for the API, then drop the cleartext network config
- [ ] App icon/branding pass; release signing config
- [ ] UI / unit tests (Compose UI tests, ViewModel tests)
- [ ] Offline cache (Room) and image/emoji support if the web app gets them
