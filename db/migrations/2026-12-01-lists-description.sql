-- Adds lists.description to a database created before 2026-12-01.
-- Fresh volumes already get this column from db/init-sql/init-000-tabels.sql,
-- so only run this on an existing mysql_data volume (keeps your data):
--
--   docker compose exec -T db sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" listshare' < db/migrations/2026-12-01-lists-description.sql
--
-- Running it twice fails with "Duplicate column name 'description'" (harmless).

ALTER TABLE lists ADD COLUMN description VARCHAR(500) NULL AFTER title;
