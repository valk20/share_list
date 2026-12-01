# Handoff — where we stopped

> **Agents:** read this first. Before you finish, **overwrite** the sections below (don't append a diary).
> History belongs in `04_CHANGELOG.md`; the long-term plan in `03_ROADMAP.md`.

**Last updated:** 2026-12-01

---

## Current state

- **MVP feature-complete in code.** All tracked API routes exist (`backend/src/routes/`), and the frontend has every page: feed, list detail, create/edit, profile, public user page.
- The earlier logging/UI batch is committed.
- **Uncommitted on `main`:** frontend restyle from the "ShareList style picker" artifact — sidebar nav, feed as table rows, filled-pill search with Ctrl K, soft-tint secondary buttons, segmented category filter (see changelog 2026-12-01). Tests, lint and build pass; not yet checked by eye in a browser.

## Next steps (in order)

1. **Look over the restyle in the browser** (EN + HE/RTL, light + dark, phone width), then commit (ask the user first).
2. **Restyle part 2:** choose a "look" in the style picker (palette/font/radius) and remove leftover gradients/glow/glass on other pages.
3. **Seed data (cold start):** replace/extend `db/init-sql/init-002-seed-dev.sql` with realistic, high-quality public checklists across all categories in `frontend/src/constants/categories.ts`. Keep the dev test users.
4. **Backend endpoints the frontend already calls** (see `06_API_ROUTES.md` → Backend to-do):
   `PUT /users/me`, `GET /users/:id/lists`, `GET /users/me/likes`, `?sort=` on `GET /lists`, `lists.description` column, `completed_count` on my-lists.
5. **Tests:** backend has none (`npm test` is a placeholder). Add a runner (e.g. vitest + supertest) and cover auth, ownership (403s) and fork.
6. **Polish:** fix the known issues below.

## Known issues / tech debt

- 🔴 **Passwords are stored and compared in plain text.** The frontend sends the raw password in a field named `passwordHash`; `usersRouter.js` saves it to `password_hash` and compares with `!==`. Fix with bcrypt (hash on register, `bcrypt.compare` on login) and rehash seed users. The seed file must then contain real hashes.
- `GET /users/:id` returns the user's **email** publicly (the UI hides it, the API shouldn't send it).
- `.env.example` is listed in `.gitignore`, so new clones get no template.
- `docs/05_BACKEND.md` describes the original plan (Prisma, bcrypt, controllers/services layout) — not what was built.
- Backend `npm test` exits with an error (placeholder script).

## Open questions (for the user)

- Which "look" from the style picker (Monochrome / Product blue / Editorial / Midnight / keep today's)? Only components were chosen so far.

- Should `HANDOFF.md` be committed for the team, or kept personal like `CLAUDE.local.md`?
- Seed data: how many lists per category, and in which language(s) (the UI is bilingual)?
