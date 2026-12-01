# Changelog & Engineering Decisions

> Newest first. Record **what changed and why** (decisions, trade-offs) — not a file-by-file diff; git has that.

## [2026-12-01] - Frontend restyle from the "ShareList style picker"

### Changed

- **Navbar → sidebar** (`components/common/Navbar.tsx`, `.app-shell` in `App.tsx`): left rail (right in Hebrew, via logical CSS) with pages, a category shortcut list (`/feed?category=…`) and account controls in the footer. Under 860px it collapses into a top bar and hides the categories.
- **Feed cards → table rows** (`FeedPage.tsx`): columns list / category / items / likes / comments; the title link still stretches over the whole row. Under 720px category and comments columns hide. New `SkeletonTableRows`.
- **Search → filled pill with Ctrl K hint**; Ctrl+K / Cmd+K focuses the box from anywhere on the feed.
- **Buttons → soft tint**: `.btn-secondary` is now an accent tint with no border (new `--soft-*` tokens), app-wide.
- **Category filter → segmented control** (`.seg-control`), replacing the gradient chips on the feed.
- `CATEGORY_COLORS` moved to `constants/categories.ts` so sidebar dots and feed rows match.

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
