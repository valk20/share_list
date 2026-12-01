# Handoff — where we stopped

> **Agents:** read this first. Before you finish, **overwrite** the sections below (don't append a diary).
> History belongs in `04_CHANGELOG.md`; the long-term plan in `03_ROADMAP.md`.

**Last updated:** 2026-11-30

---

## Current state

- **MVP feature-complete in code.** All 21 tracked API routes exist (`backend/src/routes/`), and the frontend has every page: feed, list detail, create/edit, profile, public user page.
- **Large uncommitted batch on `main`** (~34 modified + 13 new files, not yet committed):
  - Backend: winston JSON logging (`config/logger.js`, `middleware/requestLogger.js`, request id header `X-Request-Id`), central `errorHandler` + `notFoundHandler`, routes switched to `req.log`.
  - Frontend: Toast notifications, Skeleton loaders, `EditProfileDialog`, `UserPage` (`/users/:id`), feed "Load more" pagination (`utils/pagination.ts`), i18n helpers (`i18n/format.ts`, `appStrings.ts`), big UI/CSS refresh.
  - Tests: `format.test.ts`, `pagination.test.ts`, `newEndpoints.test.ts`; Postman collection expanded.
- Docs were refreshed on 2026-11-30 to match the code (roadmap, architecture, API tracker).

## Next steps (in order)

1. **Commit the uncommitted batch** (ask the user first; consider splitting backend / frontend / tests).
2. **Seed data (cold start):** replace/extend `db/init-sql/init-002-seed-dev.sql` with realistic, high-quality public checklists across all categories in `frontend/src/constants/categories.ts`. Keep the dev test users.
3. **Backend endpoints the frontend already calls** (see `06_API_ROUTES.md` → Backend to-do):
   `PUT /users/me`, `GET /users/:id/lists`, `GET /users/me/likes`, `?sort=` on `GET /lists`, `lists.description` column, `completed_count` on my-lists.
4. **Tests:** backend has none (`npm test` is a placeholder). Add a runner (e.g. vitest + supertest) and cover auth, ownership (403s) and fork.
5. **Polish:** fix the known issues below.

## Known issues / tech debt

- 🔴 **Passwords are stored and compared in plain text.** The frontend sends the raw password in a field named `passwordHash`; `usersRouter.js` saves it to `password_hash` and compares with `!==`. Fix with bcrypt (hash on register, `bcrypt.compare` on login) and rehash seed users. The seed file must then contain real hashes.
- `GET /users/:id` returns the user's **email** publicly (the UI hides it, the API shouldn't send it).
- `.env.example` is listed in `.gitignore`, so new clones get no template.
- `docs/05_BACKEND.md` describes the original plan (Prisma, bcrypt, controllers/services layout) — not what was built.
- Backend `npm test` exits with an error (placeholder script).

## Open questions (for the user)

- Should `HANDOFF.md` be committed for the team, or kept personal like `CLAUDE.local.md`?
- Seed data: how many lists per category, and in which language(s) (the UI is bilingual)?
