# Handoff — where we stopped

> **Agents:** read this first. Before you finish, **overwrite** the sections below (don't append a diary).
> History belongs in `04_CHANGELOG.md`; the long-term plan in `03_ROADMAP.md`.

**Last updated:** 2026-12-01

---

## Current state

- **MVP feature-complete in code.** All tracked API routes exist (`backend/src/routes/`), and the frontend has every page: feed, list detail, create/edit, profile, public user page.
- The earlier logging/UI batch is committed.
- **Uncommitted on `main`:** frontend restyle from the "ShareList style picker" artifact — sidebar nav, feed as table rows, filled-pill search with Ctrl K, soft-tint secondary buttons, segmented category filter (see changelog 2026-12-01). Tests, lint and build pass; not yet checked by eye in a browser. Also fixed: Hebrew search placeholder hidden under "Ctrl K", cramped EN/עב button.
- **Uncommitted, new: `android/`**, a native Kotlin + Compose app on the same API (see `android/README.md`). `assembleDebug` builds with no warnings; **not yet run on an emulator or phone**.

## Next steps (in order)

1. **Run the Android app** in Android Studio against the Docker backend (EN + HE, light + dark). Then put it on the user's phone through Tailscale (`android/README.md` → "On your phone"; the user installs Tailscale and signs in). Then look over the web restyle in the browser and commit (ask the user first).
2. **Restyle part 2:** choose a "look" in the style picker (palette/font/radius) and remove leftover gradients/glow/glass on other pages.
3. **Seed data (cold start):** replace/extend `db/init-sql/init-002-seed-dev.sql` with realistic, high-quality public checklists across all categories in `frontend/src/constants/categories.ts`. Keep the dev test users.
4. **Backend endpoints the frontend already calls** (see `06_API_ROUTES.md` → Backend to-do):
   `PUT /users/me`, `GET /users/:id/lists`, `GET /users/me/likes`, `?sort=` on `GET /lists`, `lists.description` column, `completed_count` on my-lists.
5. **Tests:** backend has none (`npm test` is a placeholder). Add a runner (e.g. vitest + supertest) and cover auth, ownership (403s) and fork.
6. **Polish:** fix the known issues below.

## Known issues / tech debt

- 🔴 **Passwords are stored and compared in plain text.** The frontend sends the raw password as `passwordHash`; `usersRouter.js` stores it and compares with `!==`. Fix with bcrypt and rehash seed users.
- `GET /lists` accepts any `limit` (no upper cap).
- Input validation still missing on register, list title/category, items, comments.
- `.env.example` is in `.gitignore`, so new clones get no template.
- `docs/05_BACKEND.md` describes the original plan (Prisma, bcrypt, controllers/services) — not what was built.
- Backend `npm test` is a placeholder that exits with an error.
- Android: the repo lives in OneDrive, which locked files in `android/app/build/` mid-build (AccessDeniedException). Fixed by moving the build dir to `~/.sharelist-android-build/` (root `android/build.gradle.kts`); `android/.gradle/` is still inside OneDrive.
- API is now bound to `127.0.0.1` (`API_BIND`). MySQL (3306, default root password) and Grafana (3001) are **still published on all interfaces**: bind them to 127.0.0.1 too unless someone needs LAN access.
- `package-lock.json` is gitignored (root `.gitignore`, backend and frontend), so installs aren't reproducible and `npm ci` can't be used.

## Open questions (for the user)

- Which "look" from the style picker (Monochrome / Product blue / Editorial / Midnight / keep today's)? Only components were chosen so far.

- Should `HANDOFF.md` be committed for the team, or kept personal like `CLAUDE.local.md`?
- Seed data: how many lists per category, and in which language(s) (the UI is bilingual)?
- Should `package-lock.json` be committed (reproducible installs, `npm ci` in Docker)?
