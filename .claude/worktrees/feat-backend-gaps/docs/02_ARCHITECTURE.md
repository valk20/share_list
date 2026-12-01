# Architecture & Technical Design

## 1. Tech Stack Overview

- **Database:** MySQL 8.4 in Docker Compose (named volume `mysql_data`). Schema + seed in `db/init-sql/`, run only on an empty volume.
- **Backend API:** Node.js 20+, Express 5 (ES modules), JWT auth (`jsonwebtoken`, 7-day tokens), winston JSON logging. Exposed on host port 4000 under `/api/v1`.
- **Frontend Client:** React 19 + TypeScript + Vite, react-router 7, lucide-react icons, plain CSS, English/Hebrew (RTL) i18n. Served by nginx on port 8080.
- **ORM / Query Layer:** None — raw SQL with `mysql2/promise` and `?` placeholders.
- **Observability:** Grafana 12 on port 3001, reading MySQL through the read-only user `grafana_reader` (dashboards in `grafana/dashboards/`; `arch_nodes` / `arch_edges` tables feed the Architecture Map).

```text
browser ──► frontend (nginx :8080) ──► api (Express :4000 → :3000) ──► db (MySQL :3306) ◄── grafana (:3001)
```

## 2. Core Data Entities & Schema

- `users`:
  - `id` (PK)
  - `username` (VARCHAR, Unique)
  - `email` (VARCHAR, Unique)
  - `password_hash` (VARCHAR)
  - `created_at` (TIMESTAMP)
- `lists`:
  - `id` (PK)
  - `owner_id` (FK -> users.id)
  - `title` (VARCHAR)
  - `category` (VARCHAR)
  - `is_public` (BOOLEAN, default: false)
  - `forked_from_id` (FK -> lists.id, nullable)
  - `created_at` (TIMESTAMP)
- `list_items`:
  - `id` (PK)
  - `list_id` (FK -> lists.id, CASCADE DELETE)
  - `title` (VARCHAR)
  - `is_completed` (BOOLEAN, default: false)
  - `created_at` (TIMESTAMP)
- `list_likes`:
  - `id` (PK)
  - `list_id` (FK -> lists.id)
  - `user_id` (FK -> users.id)
  - `created_at` (TIMESTAMP)
- `list_comments`:
  - `id` (PK)
  - `list_id` (FK -> lists.id)
  - `user_id` (FK -> users.id)
  - `content` (TEXT)
  - `created_at` (TIMESTAMP)
