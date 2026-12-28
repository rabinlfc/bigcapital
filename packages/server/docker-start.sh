#!/bin/sh
# Default command of the server image: bring the schema up to date, then serve.
# A failed migration exits non-zero, so new code never serves an old schema.
set -e

if [ "${DB_MIGRATE_ON_START:-true}" != "false" ]; then
  # The migration directories are resolved from the server package.
  cd /app/packages/server
  node dist/cli.js system:migrate:latest
  node dist/cli.js tenants:migrate:latest
  cd /app
fi

exec node packages/server/dist/main.js
