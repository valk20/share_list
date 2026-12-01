#!/bin/bash
# Sets the grafana_reader password from GF_MYSQL_PASSWORD (passed in by docker-compose),
# so the password lives only in .env and always matches what Grafana uses.
# Numbered 003 so it runs after the other init scripts; it is safe in any order anyway:
# it creates the user if missing, and the GRANTs stay in the .sql file.
# Runs only on the first start of an empty mysql_data volume, like every init script.
set -e

if [ -z "${GF_MYSQL_PASSWORD:-}" ]; then
  echo "init-003-grafana-password.sh: GF_MYSQL_PASSWORD is empty, skipping" >&2
  return 0 2>/dev/null || exit 0
fi

# Escape single quotes for the SQL string literal
GF_PW_SQL=${GF_MYSQL_PASSWORD//\'/\'\'}

mysql --protocol=socket -uroot -p"${MYSQL_ROOT_PASSWORD}" <<-EOSQL
	CREATE USER IF NOT EXISTS 'grafana_reader'@'%' IDENTIFIED BY '${GF_PW_SQL}';
	ALTER USER 'grafana_reader'@'%' IDENTIFIED BY '${GF_PW_SQL}';
	FLUSH PRIVILEGES;
EOSQL

echo "init-003-grafana-password.sh: grafana_reader password set from GF_MYSQL_PASSWORD"
