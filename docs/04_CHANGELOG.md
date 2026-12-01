# Changelog & Engineering Decisions

> Newest first. Record **what changed and why** (decisions, trade-offs) — not a file-by-file diff; git has that.

## [2026-12-01] - Android app (`android/`)

### Added

- **Native Android app** in Kotlin + Jetpack Compose that calls the existing `/api/v1`. It covers what the website has: feed (search, categories, newest/popular, paging), list detail (tick/add/rename/delete items, like, fork, comments), create/edit list, sign in/register, profile (my lists, liked, edit profile, delete account), public user page, and settings.
- English/Hebrew switch inside the app with full RTL, plus light/dark/system theme. Both are saved on the device with the session.

### Decided

- **Native over a WebView/Capacitor wrapper**: the user chose a real Android app. The trade-off is a second UI to maintain next to the React one.
- **In-app i18n (`i18n/Strings.kt`) instead of Android `res/values-*`**, so the language switches instantly like the website instead of following the phone's system language.
- **Versions match the Android Studio already installed** (AGP 9.4.1 with built-in Kotlin, Gradle 9.6, SDK 37), so opening the project doesn't download a second toolchain.
- **API URL in `gradle.properties`** (`shareListApiUrl`, default `http://10.0.2.2:4000/api/v1/` for the emulator); cleartext HTTP is allowed for local dev only.
- A `DataEvents` counter makes screens on the back stack reload after any change (no Room/cache yet).

### Security: phone access through Tailscale

- **The API port is now published on `127.0.0.1` only** (`API_BIND` in `docker-compose.yml`, default `127.0.0.1`). Before this it listened on every network interface, so anyone on the same Wi-Fi could call it. The web frontend (nginx → `api` over the Docker network), the Vite dev proxy and the emulator (`10.0.2.2` = host loopback) don't need anything more.
- **The phone reaches the API with Tailscale Serve** (`tailscale serve --bg 4000`): HTTPS with a real certificate, only on the private tailnet, no router port-forwarding. A Tailscale access rule allows only the phone → PC on port 443. Chosen over "home Wi-Fi + firewall rule" (doesn't work away from home) and "port-forward + API key" (public plain HTTP while passwords are still stored unhashed).
- The Android app now allows plain HTTP only to `10.0.2.2` / `localhost`; everything else must be HTTPS.

## [2026-12-01] - Frontend restyle from the "ShareList style picker"

### Changed

- **Navbar → sidebar** (`components/common/Navbar.tsx`, `.app-shell` in `App.tsx`): left rail (right in Hebrew, via logical CSS) with pages, a category shortcut list (`/feed?category=…`) and account controls in the footer. Under 860px it collapses into a top bar and hides the categories.
- **Feed cards → table rows** (`FeedPage.tsx`): columns list / category / items / likes / comments; the title link still stretches over the whole row. Under 720px category and comments columns hide. New `SkeletonTableRows`.
- **Search → filled pill with Ctrl K hint**; Ctrl+K / Cmd+K focuses the box from anywhere on the feed.
- **Buttons → soft tint**: `.btn-secondary` is now an accent tint with no border (new `--soft-*` tokens), app-wide.
- **Category filter → segmented control** (`.seg-control`), replacing the gradient chips on the feed.
- `CATEGORY_COLORS` moved to `constants/categories.ts` so sidebar dots and feed rows match.

### Fixed

- **Hebrew search placeholder hidden under "Ctrl K"**: the input's `dir="auto"` treats an empty value as left-to-right, which flipped its `padding-inline`. The padding now sits on `.search-pill`, which follows the page direction, and `dir="auto"` only applies once there's text.
- **Language button cramped**: it holds an icon plus "EN"/"עב" but was stuck in the 30px icon square. The new `.lang-btn` class gives it auto width, padding and a small margin.

### Decided

- The user picked components but no "look" in the picker, so the current indigo palette and fonts stay; the new components use plain tokens (no glow/gradient) so a future palette swap is just token changes.

## [2026-11-30] - Agent handoff system & docs refresh

### Added

- `CLAUDE.local.md` (personal, gitignored): agent guide with start/end-of-session routine, stack, commands, code map.
- `docs/00_HANDOFF.md`: single "where we stopped" file, overwritten each session.
- Roadmap phases 5 (backend gaps the frontend already calls) and 6 (quality & hardening).

### Changed

- Docs synced with the code: all 23 tracked routes ticked in `06_API_ROUTES.md`; its backend to-do now lists only truly missing endpoints; real stack written into `02_ARCHITECTURE.md`; outdated-plan banner on `05_BACKEND.md`.

### Decided

- Session context lives in repo markdown (handoff + roadmap + changelog), not in chat transcripts, so any agent or new session can resume.

## [2026-11-29 → 30] - Logging, error handling & UI polish (uncommitted at time of writing)

### Added

- Backend: winston JSON logger with secret masking, per-request logger + `X-Request-Id`, central `errorHandler` / `notFoundHandler`.
- Frontend: toasts, skeleton loaders, edit-profile dialog, public `UserPage`, feed "Load more" pagination, i18n format helpers; unit tests for pagination, format and new endpoints.

### Why

- JSON logs on stdout can be read with `docker compose logs` and later shipped to Grafana/Loki; masking keeps passwords and tokens out of logs.
- The frontend was built ahead of the backend against documented contracts, showing "not available on the server yet" until each endpoint lands.

## [2026-10 → 2026-11-29] - MVP build (see git history)

- Express API with all list, item, like, comment, fork and user routes; MySQL schema + dev seed; React frontend; Grafana dashboards (overview, aggregations, architecture map). Merged via PRs #1–#4.
- **Decision:** raw SQL with `mysql2` instead of the originally planned Prisma ORM.

## [2026-09-26] - Initial Project Inception

### Added

- Formulated the concept: A social checklist-sharing platform.
- Defined documentation blueprint in Markdown under `/docs`.
- Outlined MVP entity relationships (Users, Lists, Items, Likes, Comments).
- Established local containerized environment workflow using Docker Compose and environment variables.
