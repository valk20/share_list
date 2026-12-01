# Changelog & Engineering Decisions

> Newest first. Record **what changed and why** (decisions, trade-offs) — not a file-by-file diff; git has that.

## [2026-12-01] - Backend gaps closed (roadmap phase 5)

### Added

- `PUT /users/me`, `GET /users/:id/lists`, `GET /users/me/likes`, `?sort=newest|popular` on `GET /lists`, `completed_count` on my-lists, `lists.description` (create, edit, fork, every read).
- `backend/src/utils/listQueries.js`: one definition of the "feed fields" SELECT, shared by the three feed-shaped endpoints.
- `db/migrations/2026-12-01-lists-description.sql` for databases created before this change.
- Postman: requests for every new endpoint and its error cases.

### Changed

- `GET /users/:id` no longer returns `email` (privacy fix). Frontend has a `PublicUser` type for it.
- Feed counts use correlated subqueries instead of `LEFT JOIN likes/comments/items` + `COUNT(DISTINCT)`; the old joins multiplied rows (likes × comments × items) before grouping.

### Decided

- `description` is `VARCHAR(500)`, not `TEXT`: matches the UI limit and lets the DB enforce it.
- `PUT /users/me` returns a fresh token because the JWT embeds username/email; nothing server-side reads those claims, so the old token keeps working too.
- `GET /users/me/likes` includes my own private lists I liked (I can still open them), ordered by when I liked them.
- Unknown `sort` values are a `400` rather than silently falling back, so typos show up.
- `completed_count` uses `COUNT(CASE …)` because mysql2 returns `SUM()` as a DECIMAL string.
- Work done on branch `worktree-feat-backend-gaps` (background-job worktree), for the user to review and merge.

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
