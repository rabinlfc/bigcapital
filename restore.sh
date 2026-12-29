#!/usr/bin/env bash
# Restore a backup made by backup.sh. Run it next to docker-compose.prod.yml and .env.
#   ./restore.sh <backup-folder>                     everything: databases and attachments
#   ./restore.sh <backup-folder> <organization-id>   one company's books only
# A full restore leaves the server STOPPED so you can check what will run on start.
set -euo pipefail
umask 077

SHA=(sha256sum); [ "$(uname)" = Darwin ] && SHA=(shasum -a 256)   # macOS lacks a compatible sha256sum
SRC=$(cd "${1:?usage: restore.sh <backup-folder> [organization-id]}" && pwd); ORG=${2:-}
MYSQL=bigcapital-mysql GARAGE=bigcapital-garage
[ -f .env ] || { echo "No .env here. On a new server first run: tar -xzf $SRC/config.tar.gz" >&2; exit 1; }
sql() { docker exec -i "$MYSQL" sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" --default-character-set=utf8mb4 -N "$@"' sh "$@"; }
envval() { sed -n "s/^$1=//p" .env | tail -1 | tr -d "\r\"'"; }
PREFIX=$(envval TENANT_DB_NAME_PERFIX); PREFIX=${PREFIX:-bigcapital_tenant_}
# The same compose files a plain `docker compose` would use here.
FILES=${COMPOSE_FILE:-$(envval COMPOSE_FILE)}; FILES=${FILES:-docker-compose.prod.yml}; FILES=${FILES//:/ }
COMPOSE=(docker compose); for f in $FILES; do COMPOSE+=(-f "$f"); done
# Compose reports progress on stderr too, so show it only when the command fails.
compose() { local out; out=$("${COMPOSE[@]}" "$@" 2>&1) || { echo "$out" >&2; return 1; }; }

# Compose only manages containers started from this folder, and their names are fixed.
FROM=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.working_dir"}}' "$MYSQL" 2>/dev/null || true)
if [ -d "$FROM" ] && ! [ "$FROM" -ef . ]; then
  echo "Bigcapital was started from $FROM, not from this folder. Nothing was changed." >&2
  USED=$(docker inspect -f '{{index .Config.Labels "com.docker.compose.project.config_files"}}' "$MYSQL")
  echo "Restore there, or stop it first (never add -v, it deletes the data):  docker compose -f ${USED//,/ -f } down" >&2
  exit 1
fi

(cd "$SRC" && "${SHA[@]}" -c SHA256SUMS >/dev/null) || { echo "Backup is damaged. Nothing was changed." >&2; exit 1; }
if [ -n "$ORG" ]; then
  grep -qx "$PREFIX$ORG" "$SRC/databases.txt" || { echo "No $PREFIX$ORG in this backup. Nothing was changed." >&2; exit 1; }
fi
# A server that lacks a migration recorded in the backup can neither migrate nor
# safely run that data, so find out now rather than after replacing everything.
echo "Checking that the configured server version can run this backup..."
known=$("${COMPOSE[@]}" run --rm --no-deps -T server sh -c \
  'ls /app/packages/server/dist/database/tenant/migrations /app/packages/server/src/database/system/migrations' </dev/null)
missing=$(gzip -dc "$SRC/databases.sql.gz" | grep -F 'INSERT INTO `knex_migrations`' \
  | grep -oE "'[0-9]{14}_[^']+\.js'" | tr -d "'" | sort -u | comm -23 - <(sort -u <<<"$known") || true)
if [ -n "$missing" ]; then
  echo "The server configured here ($FILES) lacks migrations this backup already has:" >&2
  printf '  %s\n' $missing >&2
  echo "Use the version that made the backup, or a newer one: see server-image.txt and source-commit.txt" >&2
  echo "in the backup. For your own build, see docker-compose.local.yml. Nothing was changed." >&2
  exit 1
fi

echo "This REPLACES ${ORG:+the books of $ORG in }the current data with the backup $(basename "$SRC")."
read -rp "Type RESTORE to continue: " answer; [ "$answer" = RESTORE ] || { echo "Cancelled. Nothing was changed."; exit 1; }
STATE="The current data was not changed, but the server may be stopped."
trap 's=$?; [ "$s" = 0 ] || echo "RESTORE FAILED. $STATE" >&2' EXIT

# Stop everything that writes, including the auto-updater that could restart the server.
"${COMPOSE[@]}" stop auto-update 2>/dev/null || true   # may be disabled in the compose file
compose stop server
compose up -d mysql redis
# On a new server the first start takes a while. Ready = answers over TCP with the app's own login.
for i in $(seq 1 90); do
  docker exec "$MYSQL" sh -c 'mysql -h127.0.0.1 -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -e "SELECT 1"' >/dev/null 2>&1 && break
  [ "$i" = 90 ] && { echo "Database did not become ready." >&2; exit 1; }
  sleep 2
done

STATE="The data may be partly restored: do not start the server. Fix the cause and run this again."
if [ -n "$ORG" ]; then
  # The dump's header (character set, key checks) plus only this company's section.
  gzip -dc "$SRC/databases.sql.gz" | awk -v want="-- Current Database: \`$PREFIX$ORG\`" \
    '/^-- Current Database: /{seen=1; on=($0==want)} !seen||on' | sql
else
  gzip -dc "$SRC/databases.sql.gz" | sql
  if [ -f "$SRC/garage.tar.gz" ]; then
    IMG=$(docker inspect -f '{{.Config.Image}}' "$MYSQL")   # by name: a rebuild deletes the old ID
    compose up --no-start garage; compose stop garage
    gzip -dc "$SRC/garage.tar.gz" | docker run --rm -i --volumes-from "$GARAGE" --entrypoint sh "$IMG" \
      -c 'find /var/lib/garage -mindepth 1 -delete && tar -C /var/lib/garage -xf -'
    compose up -d garage
  fi
  if [ -f "$SRC/local-files.tar.gz" ]; then   # older backups do not have it
    # As the server's own user, so that it can read them. Files that are not in the
    # backup stay: no restored record points at them, and they may be the only copy.
    gzip -dc "$SRC/local-files.tar.gz" | "${COMPOSE[@]}" run --rm --no-deps -T server tar -C /app/local-files -xf -
  fi
fi
# Queued jobs (emails, cost runs) describe data that is gone. The app re-creates its schedules.
"${COMPOSE[@]}" exec -T redis redis-cli FLUSHALL </dev/null >/dev/null

# Bring an older backup up to the schema the installed server version expects.
"${COMPOSE[@]}" run --rm --no-deps -T -w /app/packages/server server \
  sh -c 'node dist/cli.js system:migrate:latest && node dist/cli.js tenants:migrate:latest' </dev/null

echo; echo "Data restored. The server is still stopped."
echo "Recurring items already due. They are created, and invoices marked 'email' are sent, within 10 minutes of start:"
for db in $(sql -e "SELECT schema_name FROM information_schema.schemata WHERE LEFT(schema_name, CHAR_LENGTH('$PREFIX'))='$PREFIX'"); do
  sql "$db" -e "SELECT DATABASE(), 'invoice', ID, PROFILE_NAME, NEXT_INVOICE_DATE, DELIVERY_MODE FROM RECURRING_INVOICES WHERE STATUS='active' AND NEXT_INVOICE_DATE<=CURDATE()
    UNION ALL SELECT DATABASE(), 'journal', ID, '', NEXT_JOURNAL_DATE, '' FROM RECURRING_JOURNALS WHERE STATUS='active' AND NEXT_JOURNAL_DATE<=CURDATE()"
done | grep . || echo "  none"
echo; echo "When you are happy with that list, start with:  ${COMPOSE[*]} up -d"
