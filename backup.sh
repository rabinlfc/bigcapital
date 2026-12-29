#!/usr/bin/env bash
# Back up a self-hosted Bigcapital (docker-compose.prod.yml, or your own build
# through COMPOSE_FILE in .env; see docker-compose.local.yml).
# Usage, from the folder holding docker-compose.prod.yml and .env:
#   ./backup.sh [destination-folder]        (default: ./backups)
# The result contains your books AND your secrets (.env). Encrypt it off-site.
set -euo pipefail
umask 077

SHA=(sha256sum); [ "$(uname)" = Darwin ] && SHA=(shasum -a 256)   # macOS lacks a compatible sha256sum
ROOT=${1:-./backups}
MYSQL=bigcapital-mysql GARAGE=bigcapital-garage SERVER=bigcapital-server
[ -f .env ] && [ -f docker-compose.prod.yml ] || { echo "Run this next to .env and docker-compose.prod.yml" >&2; exit 1; }
envval() { sed -n "s/^$1=//p" .env | tail -1 | tr -d "\r\"'"; }
# The same compose files a plain `docker compose` would use here.
FILES=${COMPOSE_FILE:-$(envval COMPOSE_FILE)}; FILES=${FILES:-docker-compose.prod.yml}; FILES=${FILES//:/ }

[ "$(docker inspect -f '{{.State.Running}}' "$MYSQL")" = true ] || { echo "$MYSQL is not running. Nothing was backed up." >&2; exit 1; }
# Another folder's .env and compose files would not match the data being saved.
FROM=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$MYSQL")
if [ -d "$FROM" ] && ! [ "$FROM" -ef . ]; then
  echo "Bigcapital is running from $FROM, not from this folder. Run backup.sh there. Nothing was backed up." >&2; exit 1
fi

mkdir -p "$ROOT"
OUT=$(cd "$ROOT" && pwd)/$(date -u +%Y%m%dT%H%M%SZ)
TMP=$OUT.incomplete          # renamed only when every step has succeeded
mkdir "$TMP"
GARAGE_STOPPED=
finish() {
  status=$?
  if [ -n "$GARAGE_STOPPED" ] && ! docker start "$GARAGE" >/dev/null; then
    echo "Could not start $GARAGE again. Attachments are unavailable until you run: docker start $GARAGE" >&2; status=1
  fi
  [ "$status" = 0 ] || echo "BACKUP FAILED. Do not use $TMP" >&2
  exit "$status"
}
trap finish EXIT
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
  # Already on this server, and has tar. By name: a rebuild deletes the old image ID.
  IMG=$(docker inspect -f '{{.Config.Image}}' "$MYSQL")
  GARAGE_STOPPED=1
  docker stop "$GARAGE" >/dev/null
  docker run --rm --volumes-from "$GARAGE:ro" --entrypoint tar "$IMG" -C /var/lib/garage -cf - . | gzip > "$TMP/garage.tar.gz"
  docker start "$GARAGE" >/dev/null
  GARAGE_STOPPED=
fi
#    The local attachments, used when FILE_STORAGE_DRIVER=local. Read through the
#    server's own mount, so it works for a folder and for a Docker volume.
LOCAL_FILES=/app/local-files
if docker inspect -f '{{range .Mounts}}{{println .Destination}}{{end}}' "$SERVER" | grep -qx "$LOCAL_FILES"; then
  IMG=$(docker inspect -f '{{.Config.Image}}' "$MYSQL")
  docker run --rm --volumes-from "$SERVER:ro" --entrypoint tar "$IMG" -C "$LOCAL_FILES" -cf - . | gzip > "$TMP/local-files.tar.gz"
elif docker exec "$SERVER" sh -c 'ls -A "$1" 2>/dev/null | grep -q .' sh "$LOCAL_FILES"; then
  echo "$SERVER keeps attachments in $LOCAL_FILES without a folder or volume behind it" >&2; exit 1
fi

# 3. Secrets and config, plus the exact server version this data belongs to.
# shellcheck disable=SC2086
tar -czf "$TMP/config.tar.gz" .env docker $FILES
# A rebuild since the server started deletes the image it runs, so fall back to the name.
docker image inspect -f '{{join .RepoDigests "\n"}}' "$(docker inspect -f '{{.Image}}' "$SERVER")" > "$TMP/server-image.txt" 2>/dev/null \
  || docker inspect -f '{{.Config.Image}}' "$SERVER" > "$TMP/server-image.txt"
# Your own build is not in any registry: note the commit to rebuild it from.
git describe --always --dirty --abbrev=40 --exclude '*' > "$TMP/source-commit.txt" 2>/dev/null || rm -f "$TMP/source-commit.txt"

(cd "$TMP" && "${SHA[@]}" -- * > SHA256SUMS)
mv "$TMP" "$OUT"
echo "Backup complete: $OUT ($(wc -l < "$OUT/databases.txt") databases, $(du -sh "$OUT" | cut -f1))"
