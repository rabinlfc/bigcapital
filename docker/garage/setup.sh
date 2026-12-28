#!/usr/bin/env bash
#
# One-time bootstrap for the self-hosted Garage (S3) server.
#
# Run it on the Docker host, from the repository root, once the garage
# container is up:
#
#   docker compose up -d garage        # add -f docker-compose.prod.yml in production
#   bash docker/garage/setup.sh
#
# The Garage image contains only the /garage binary (no shell), so this script
# cannot run inside the container; it calls the binary through
# `docker compose exec` instead.
#
# Settings are read from the environment, then from `.env`:
#   S3_BUCKET            bucket to create (default "bigcapital").
#   GARAGE_LOCAL_ZONE    zone of the node in the layout (default "dc1").
#   GARAGE_CAPACITY      capacity of the node in the layout (default "10G").
#
# Re-running is harmless: an applied layout, the access key and the bucket are
# kept as they are, and the same credentials are printed again.

set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/../.."

KEY_NAME="bigcapital"

die() {
  echo "ERROR: $*" >&2
  exit 1
}

# setting NAME DEFAULT: value from the environment, `.env` or the default.
setting() {
  local value="${!1:-}"
  if [ -z "${value}" ] && [ -f .env ]; then
    value=$(sed -n "s/^[[:space:]]*$1=//p" .env | tail -n1 |
      sed -e 's/[[:space:]]#.*$//' -e 's/[[:space:]]*$//' \
        -e 's/^"\(.*\)"$/\1/' -e "s/^'\(.*\)'\$/\1/")
  fi
  echo "${value:-$2}"
}

# Lower log levels hide the connection logs; errors are still printed.
garage() {
  docker --log-level error compose exec -T -e RUST_LOG=error garage /garage "$@" </dev/null
}

# field LABEL: value of a "LABEL: value" line read from stdin.
field() {
  sed -n "s/^$1:[[:space:]]*//p"
}

GARAGE_LOCAL_ZONE=$(setting GARAGE_LOCAL_ZONE dc1)
GARAGE_CAPACITY=$(setting GARAGE_CAPACITY 10G)
S3_BUCKET=$(setting S3_BUCKET bigcapital)

echo "==> Waiting for Garage to answer..."
ready=""
for _ in $(seq 1 15); do
  if error=$(garage status 2>&1 >/dev/null); then
    ready=1
    break
  fi
  sleep 2
done
if [ -z "${ready}" ]; then
  echo "${error}" >&2
  die "Garage is not reachable. Check that the container is running (docker compose up -d garage), that GARAGE_RPC_SECRET is set in .env (openssl rand -hex 32), and its logs (docker compose logs garage)."
fi

# A fresh node is listed under HEALTHY NODES in `garage status` before it has a
# role, so rely on the layout version: 0 means no layout was ever applied.
LAYOUT_VERSION=$(garage layout show | field "Current cluster layout version")
[ -n "${LAYOUT_VERSION}" ] || die "could not read the cluster layout version."

if [ "${LAYOUT_VERSION}" != "0" ]; then
  echo "==> Cluster layout already applied (version ${LAYOUT_VERSION}), skipping."
else
  # Prints <id> or <id>@<address>; explanatory notes go to stderr.
  NODE_ID=$(garage node id -q 2>/dev/null) || die "could not determine the node id."
  NODE_ID="${NODE_ID%%@*}"
  echo "==> Applying cluster layout (zone ${GARAGE_LOCAL_ZONE}, capacity ${GARAGE_CAPACITY})..."
  garage layout assign "${NODE_ID}" -z "${GARAGE_LOCAL_ZONE}" -c "${GARAGE_CAPACITY}" >/dev/null
  garage layout apply --version 1 >/dev/null
fi

# Garage allows several keys with the same name, and then refuses to look them
# up by name. Always work with the key id, preferring the one already in use.
KEYS=$(garage key list)
KEY_IDS=$(echo "${KEYS}" | awk -v name="${KEY_NAME}" 'NF == 2 && $2 == name { print $1 }')
CURRENT_KEY_ID=$(setting S3_ACCESS_KEY_ID "")
if [ -n "${CURRENT_KEY_ID}" ] && grep -qxF -- "${CURRENT_KEY_ID}" <<<"${KEY_IDS}"; then
  KEY_ID="${CURRENT_KEY_ID}"
else
  KEY_ID="${KEY_IDS%%$'\n'*}"
fi

if [ -n "${KEY_ID}" ]; then
  echo "==> Access key '${KEY_NAME}' already exists, reusing it."
else
  echo "==> Creating access key '${KEY_NAME}'..."
  KEY_ID=$(garage key create "${KEY_NAME}" | field "Key ID")
fi
SECRET_KEY=$(garage key info --show-secret "${KEY_ID}" | field "Secret key")
[ -n "${KEY_ID}" ] && [ -n "${SECRET_KEY}" ] || die "could not read the access key."

if garage bucket info "${S3_BUCKET}" >/dev/null 2>&1; then
  echo "==> Bucket '${S3_BUCKET}' already exists, skipping."
else
  echo "==> Creating bucket '${S3_BUCKET}'..."
  garage bucket create "${S3_BUCKET}" >/dev/null
fi

echo "==> Allowing the key on bucket '${S3_BUCKET}'..."
garage bucket allow --read --write --owner --key "${KEY_ID}" "${S3_BUCKET}" >/dev/null

cat <<EOT

================================================================
 Garage is ready. Set the following in your .env file:
================================================================
S3_REGION=garage
S3_ACCESS_KEY_ID=${KEY_ID}
S3_SECRET_ACCESS_KEY=${SECRET_KEY}
S3_ENDPOINT=http://garage:3900
S3_BUCKET=${S3_BUCKET}
S3_FORCE_PATH_STYLE=true
================================================================
If the server runs on the host instead of in Docker (development), set
S3_ENDPOINT to http://localhost:3900 instead.

Then recreate the server so it picks up the new values:
  docker compose -f docker-compose.prod.yml up -d server
EOT
