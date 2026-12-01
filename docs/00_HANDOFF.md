# Handoff — where we stopped

> **Agents:** read this first. Before you finish, **overwrite** the sections below (don't append a diary).
> History belongs in `04_CHANGELOG.md`; the long-term plan in `03_ROADMAP.md`.

**Last updated:** 2026-12-01

---

## Current state

- **MVP + backend gaps done.** The big logging/UI batch is committed on `main` (`cd1c915`, pushed).
- **Branch `worktree-feat-backend-gaps`** (not merged yet) closes roadmap phase 5. Every endpoint the frontend calls now exists:
  `PUT /users/me`, `GET /users/:id/lists`, `GET /users/me/likes`, `GET /lists?sort=newest|popular`, `lists.description`, `completed_count` on my-lists. Public `GET /users/:id` no longer leaks `email`.
- Shared feed SQL lives in `backend/src/utils/listQueries.js`.
- **Schema changed:** `lists.description VARCHAR(500) NULL`. Fresh volumes get it from `init-000-tabels.sql`; an existing `mysql_data` volume needs the migration (see Next steps), or the feed returns 500.
- Verified: SQL of all new queries run against the dev DB (on a temp table, no data changed); routers load; frontend `npm test` (53 ✓), `lint` (3 old warnings), `build` ✓. **Not yet run:** the Postman collection against the new API.

## Next steps (in order)

1. **Review and merge** `worktree-feat-backend-gaps` into `main`.
2. **Migrate the dev DB** (keeps data):
   `docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" listshare' < db/migrations/2026-12-01-lists-description.sql`
   then `docker compose up -d --build api` and run the Postman collection.
3. **Seed data (cold start):** realistic public checklists across all categories in `frontend/src/constants/categories.ts`, now with descriptions. Keep dev users 1–3.
4. **Password hashing (bcrypt)** — see Known issues.
5. **Backend tests:** add vitest + supertest; cover auth, ownership 403s, fork, and the new endpoints.

## Known issues / tech debt

- 🔴 **Passwords are stored and compared in plain text.** The frontend sends the raw password as `passwordHash`; `usersRouter.js` stores it and compares with `!==`. Fix with bcrypt and rehash seed users.
- `GET /lists` accepts any `limit` (no upper cap).
- Input validation still missing on register, list title/category, items, comments.
- `.env.example` is in `.gitignore`, so new clones get no template.
- `docs/05_BACKEND.md` describes the original plan (Prisma, bcrypt, controllers/services) — not what was built.
- Backend `npm test` is a placeholder that exits with an error.
- `package-lock.json` is gitignored (root `.gitignore`, backend and frontend), so installs aren't reproducible and `npm ci` can't be used.

## Open questions (for the user)

- Seed data: how many lists per category, and in which language(s) (the UI is bilingual)?
- Should `package-lock.json` be committed (reproducible installs, `npm ci` in Docker)?
