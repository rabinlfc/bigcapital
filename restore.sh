#!/usr/bin/env bash
# Restore a backup made by backup.sh. Run it next to docker-compose.prod.yml and .env.
#   ./restore.sh <backup-folder>                     everything: databases and attachments
#   ./restore.sh <backup-folder> <organization-id>   one company's books only
# A full restore leaves the server STOPPED so you can check what will run on start.
set -euo pipefail
umask 077

SRC=$(cd "${1:?usage: restore.sh <backup-folder> [organization-id]}" && pwd); ORG=${2:-}
COMPOSE=(docker compose -f docker-compose.prod.yml)
MYSQL=bigcapital-mysql GARAGE=bigcapital-garage
[ -f .env ] || { echo "No .env here. On a new server first run: tar -xzf $SRC/config.tar.gz" >&2; exit 1; }
sql() { docker exec -i "$MYSQL" sh -c 'exec mysql -uroot -p"$MYSQL_ROOT_PASSWORD" --default-character-set=utf8mb4 -N "$@"' sh "$@"; }
envval() { sed -n "s/^$1=//p" .env | tail -1 | tr -d "\r\"'"; }
PREFIX=$(envval TENANT_DB_NAME_PERFIX); PREFIX=${PREFIX:-bigcapital_tenant_}

(cd "$SRC" && sha256sum --quiet -c SHA256SUMS) || { echo "Backup is damaged. Nothing was changed." >&2; exit 1; }
if [ -n "$ORG" ]; then
  grep -qx "$PREFIX$ORG" "$SRC/databases.txt" || { echo "No $PREFIX$ORG in this backup. Nothing was changed." >&2; exit 1; }
fi
echo "This REPLACES ${ORG:+the books of $ORG in }the current data with the backup $(basename "$SRC")."
read -rp "Type RESTORE to continue: " answer; [ "$answer" = RESTORE ] || { echo "Cancelled. Nothing was changed."; exit 1; }

# Stop everything that writes, including the auto-updater that could restart the server.
"${COMPOSE[@]}" stop auto-update 2>/dev/null || true   # may be disabled in the compose file
"${COMPOSE[@]}" stop server 2>/dev/null
"${COMPOSE[@]}" up -d mysql redis 2>/dev/null
# On a new server the first start takes a while. Ready = answers over TCP with the app's own login.
for i in $(seq 1 90); do
  docker exec "$MYSQL" sh -c 'mysql -h127.0.0.1 -u"$MYSQL_USER" -p"$MYSQL_PASSWORD" -e "SELECT 1"' >/dev/null 2>&1 && break
  [ "$i" = 90 ] && { echo "Database did not become ready. Nothing was changed." >&2; exit 1; }
  sleep 2
done

if [ -n "$ORG" ]; then
  # The dump's header (character set, key checks) plus only this company's section.
  gzip -dc "$SRC/databases.sql.gz" | awk -v want="-- Current Database: \`$PREFIX$ORG\`" \
    '/^-- Current Database: /{seen=1; on=($0==want)} !seen||on' | sql
else
  gzip -dc "$SRC/databases.sql.gz" | sql
  if [ -f "$SRC/garage.tar.gz" ]; then
    IMG=$(docker inspect -f '{{.Image}}' "$MYSQL")
    "${COMPOSE[@]}" up --no-start garage 2>/dev/null; "${COMPOSE[@]}" stop garage 2>/dev/null
    gzip -dc "$SRC/garage.tar.gz" | docker run --rm -i --volumes-from "$GARAGE" --entrypoint sh "$IMG" \
      -c 'find /var/lib/garage -mindepth 1 -delete && tar -C /var/lib/garage -xf -'
    "${COMPOSE[@]}" up -d garage 2>/dev/null
  fi
fi
# Queued jobs (emails, cost runs) describe data that is gone. The app re-creates its schedules.
docker exec "$(docker compose -f docker-compose.prod.yml ps -q redis)" redis-cli FLUSHALL >/dev/null

# Bring an older backup up to the schema the installed server version expects.
"${COMPOSE[@]}" run --rm --no-deps -T -w /app/packages/server server \
  sh -c 'node dist/cli.js system:migrate:latest && node dist/cli.js tenants:migrate:latest' </dev/null

echo; echo "Data restored. The server is still stopped."
echo "Recurring items already due. They are created, and invoices marked 'email' are sent, within 10 minutes of start:"
for db in $(sql -e "SELECT schema_name FROM information_schema.schemata WHERE LEFT(schema_name, CHAR_LENGTH('$PREFIX'))='$PREFIX'"); do
  sql "$db" -e "SELECT DATABASE(), 'invoice', ID, PROFILE_NAME, NEXT_INVOICE_DATE, DELIVERY_MODE FROM RECURRING_INVOICES WHERE STATUS='active' AND NEXT_INVOICE_DATE<=CURDATE()
    UNION ALL SELECT DATABASE(), 'journal', ID, '', NEXT_JOURNAL_DATE, '' FROM RECURRING_JOURNALS WHERE STATUS='active' AND NEXT_JOURNAL_DATE<=CURDATE()"
done | grep . || echo "  none"
echo; echo "When you are happy with that list, start with:  docker compose -f docker-compose.prod.yml up -d"
