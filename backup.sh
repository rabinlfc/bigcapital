#!/usr/bin/env bash
# Back up a self-hosted Bigcapital (docker-compose.prod.yml, or your own build
# through COMPOSE_FILE in .env; see docker-compose.local.yml).
# Usage, from the folder holding docker-compose.prod.yml and .env:
#   ./backup.sh [destination-folder]        (default: ./backups)
# The result contains your books AND your secrets (.env). Encrypt it off-site.
set -euo pipefail
umask 077

ROOT=${1:-./backups}
MYSQL=bigcapital-mysql GARAGE=bigcapital-garage SERVER=bigcapital-server
[ -f .env ] && [ -f docker-compose.prod.yml ] || { echo "Run this next to .env and docker-compose.prod.yml" >&2; exit 1; }
envval() { sed -n "s/^$1=//p" .env | tail -1 | tr -d "\r\"'"; }
# The same compose files a plain `docker compose` would use here.
FILES=${COMPOSE_FILE:-$(envval COMPOSE_FILE)}; FILES=${FILES:-docker-compose.prod.yml}; FILES=${FILES//:/ }
COMPOSE=(docker compose); for f in $FILES; do COMPOSE+=(-f "$f"); done

mkdir -p "$ROOT"
OUT=$(cd "$ROOT" && pwd)/$(date -u +%Y%m%dT%H%M%SZ)
TMP=$OUT.incomplete          # renamed only when every step has succeeded
mkdir "$TMP"
sql() { docker exec -i "$MYSQL" sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" -N "$@"' sh "$@"; }

# 1. Databases: the system one plus one per company, in a single consistent snapshot.
SYSTEM=$(envval SYSTEM_DB_NAME); PREFIX=$(envval TENANT_DB_NAME_PERFIX); PREFIX=${PREFIX:-bigcapital_tenant_}
sql -e "SELECT schema_name FROM information_schema.schemata
        WHERE schema_name='$SYSTEM' OR LEFT(schema_name, CHAR_LENGTH('$PREFIX'))='$PREFIX'
        ORDER BY schema_name<>'$SYSTEM', schema_name" > "$TMP/databases.txt"
grep -qx "$SYSTEM" "$TMP/databases.txt" || { echo "System database '$SYSTEM' not found" >&2; exit 1; }
# shellcheck disable=SC2046
docker exec "$MYSQL" sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --quick \
  --routines --triggers --events --hex-blob --default-character-set=utf8mb4 --add-drop-database --databases "$@"' \
  sh $(cat "$TMP/databases.txt") | gzip > "$TMP/databases.sql.gz"
# mysqldump writes this line last, so a dump without it was cut short.
gzip -dc "$TMP/databases.sql.gz" | tail -1 | grep -q '^-- Dump completed' || { echo "Database dump is incomplete" >&2; exit 1; }

# 2. Attachments. After the databases, so no saved record points at a missing file.
#    Garage stops for a few seconds: its metadata file is only safe to copy at rest.
if docker inspect "$GARAGE" >/dev/null 2>&1; then
  IMG=$(docker inspect -f '{{.Image}}' "$MYSQL")   # already on this server, and has tar
  trap '"${COMPOSE[@]}" start garage >/dev/null 2>&1 || true' EXIT
  "${COMPOSE[@]}" stop garage 2>/dev/null
  docker run --rm --volumes-from "$GARAGE:ro" --entrypoint tar "$IMG" -C /var/lib/garage -cf - . | gzip > "$TMP/garage.tar.gz"
  "${COMPOSE[@]}" start garage 2>/dev/null
  trap - EXIT
fi

# 3. Secrets and config, plus the exact server version this data belongs to.
# shellcheck disable=SC2086
tar -czf "$TMP/config.tar.gz" .env docker $FILES
docker image inspect -f '{{join .RepoDigests "\n"}}' "$(docker inspect -f '{{.Image}}' "$SERVER")" > "$TMP/server-image.txt"
# Your own build is not in any registry: note the commit to rebuild it from.
git describe --always --dirty --abbrev=40 --exclude '*' > "$TMP/source-commit.txt" 2>/dev/null || rm -f "$TMP/source-commit.txt"

(cd "$TMP" && sha256sum -- * > SHA256SUMS)
mv "$TMP" "$OUT"
echo "Backup complete: $OUT ($(wc -l < "$OUT/databases.txt") databases, $(du -sh "$OUT" | cut -f1))"
