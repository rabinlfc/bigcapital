#!/bin/sh
# Updates the webapp and server containers when their images change.
#
# Watchtower cannot do this safely: it stops the old container before the new
# image has run at all, so a failed migration leaves nothing serving. Here the
# new image migrates first, in a one-off `database_migration` container, and the
# running containers are replaced only if that succeeds.

INTERVAL=${AUTO_UPDATE_INTERVAL:-3600}
SERVICES="server webapp"
# Presence marks the last attempt as failed; read by the compose healthcheck.
FAILED=/tmp/auto-update-failed
# Local-only tags that keep the running and the rejected images from being pruned.
KEEP=bigcapital-auto-update

log() { echo "$(date -u +%FT%TZ) $*"; }
fail() { log "ERROR: $*"; touch "$FAILED"; return 1; }
label() { docker inspect -f "{{ index .Config.Labels \"com.docker.compose.$1\" }}" "$(hostname)"; }

case $INTERVAL in
  '' | *[!0-9]*) log "ERROR: AUTO_UPDATE_INTERVAL must be a number of seconds, got '$INTERVAL'"; exit 1 ;;
esac
[ "$INTERVAL" -gt 0 ] || { log "Auto-update is disabled (AUTO_UPDATE_INTERVAL=0)."; exit 0; }

# Recreate the project at the path it has on the host, with the same name and
# files, so compose resolves the same configuration as `docker compose up` there.
PROJECT_DIR=$(label project.working_dir) || exit 1
rmdir "$PROJECT_DIR" 2>/dev/null
mkdir -p "$(dirname "$PROJECT_DIR")" && ln -sfn /project "$PROJECT_DIR" && cd "$PROJECT_DIR" || exit 1
COMPOSE_PROJECT_NAME=$(label project)
COMPOSE_FILE=$(label project.config_files)
COMPOSE_PATH_SEPARATOR=,
export COMPOSE_PROJECT_NAME COMPOSE_FILE COMPOSE_PATH_SEPARATOR
env_files=$(label project.environment_file)
[ -z "$env_files" ] || export COMPOSE_ENV_FILES="$env_files"
docker compose config -q || { log "ERROR: cannot load the compose project from $PROJECT_DIR"; exit 1; }

# Prints the running (or crash-looping) container of a service, if any.
container_of() { docker compose ps -q --status running --status restarting "$1" | head -n 1; }

# Points the image tags back at the running versions, so that a manual
# `docker compose up` or a recreated container does not pick the rejected ones.
restore_tags() {
  for service in $running; do
    ref=$(docker inspect -f '{{.Config.Image}}' "$(container_of "$service")") || continue
    docker tag "$ref" "$KEEP/$service:rejected"
    docker tag "$KEEP/$service:previous" "$ref"
  done
}

update() {
  running='' changed=''
  for service in $SERVICES; do
    container=$(container_of "$service")
    # Leave alone what the operator stopped.
    [ -n "$container" ] || continue
    docker tag "$(docker inspect -f '{{.Image}}' "$container")" "$KEEP/$service:previous" ||
      { fail "cannot keep the running $service image; not updating"; return 1; }
    running="$running $service"
  done
  [ -n "$running" ] || return 0

  # shellcheck disable=SC2086
  docker compose pull -q $running || { restore_tags; fail "pull failed; the running version is kept"; return 1; }

  for service in $running; do
    container=$(container_of "$service")
    ref=$(docker inspect -f '{{.Config.Image}}' "$container")
    [ "$(docker inspect -f '{{.Image}}' "$container")" = "$(docker image inspect -f '{{.Id}}' "$ref")" ] ||
      changed="$changed $service"
  done
  [ -n "$changed" ] || { rm -f "$FAILED"; return 0; }
  log "New images for:$changed"

  case $changed in *server*)
    log "Migrating the databases with the new server image"
    docker compose run --rm --no-deps -T database_migration ||
      { restore_tags; fail "migration failed; the old version keeps running, retrying in ${INTERVAL}s"; return 1; } ;;
  esac

  # shellcheck disable=SC2086
  docker compose up -d --no-deps --no-build --wait --wait-timeout 600 $changed ||
    { fail "the new version did not become healthy; check: docker compose logs$changed"; return 1; }

  for service in $changed; do
    docker image rm "$KEEP/$service:previous" "$KEEP/$service:rejected" >/dev/null 2>&1
  done
  rm -f "$FAILED"
  log "Updated:$changed"
}

log "Checking for new images every ${INTERVAL}s"
while sleep "$INTERVAL"; do update; done
