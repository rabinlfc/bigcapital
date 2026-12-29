#!/usr/bin/env bash
# Runs backup.sh once a day on a Mac, through macOS's own scheduler (launchd).
#   ./daily-backup.sh install     turn it on, and prove it with a backup right away
#   ./daily-backup.sh status      is it on, and how old is the newest backup
#   ./daily-backup.sh uninstall   turn it off (your backups stay)
#
# macOS calls `run` every hour. It backs up if there is no backup yet since the
# last 8 pm, so a day when the Mac slept or Docker was closed at 8 pm is caught
# up later. A backup you make yourself counts too. After 48 hours without a good
# backup it shows an alert, once a day, whatever the cause. It never deletes a
# finished backup.
set -euo pipefail
umask 077

HOUR=20 WARN_AFTER=48
DEST=$HOME/bigcapital-backups
LABEL=local.bigcapital.daily-backup
PLIST=$HOME/Library/LaunchAgents/$LABEL.plist
LOG=$DEST/daily-backup.log
STAGING=$DEST/.daily RUN_NOW=$DEST/.run-now RESULT=$DEST/.last-result WARNED=$DEST/.last-warning
DIR=$(cd "$(dirname "$0")" && pwd)

now=$(date +%s)
# Folder names hold the UTC time of the backup. One from the future (the clock was
# wrong once) must not hide the real newest one.
newest() {
  [ -d "$DEST" ] || return 0
  find "$DEST" -maxdepth 1 -type d -name '20*Z' 2>/dev/null | sort \
    | awk -v max="$DEST/$(date -u +%Y%m%dT%H%M%SZ)" '$0 <= max' | tail -1
}
made_at() { if [ -n "$1" ]; then date -j -u -f %Y%m%dT%H%M%SZ "$(basename "$1")" +%s; else echo 0; fi; }
day() { date -r "$1" +%Y-%m-%d; }
period() { day $(($1 - HOUR * 3600)); }   # the day whose 8 pm most recently passed

show_alert() {
  osascript -e 'on run argv' -e 'try' -e 'activate' -e 'end try' \
    -e 'display alert (item 1 of argv) message (item 2 of argv) giving up after 80000' -e 'end run' \
    "$1" "$2" >/dev/null 2>&1 &
}

run() {
  local forced='' last out made
  mkdir -p "$DEST"
  last=$(made_at "$(newest)")
  if [ -e "$RUN_NOW" ]; then
    forced=1; rm -f "$RUN_NOW"
  else
    [ "$(period "$last")" != "$(period "$now")" ] || return 0
    # Someone is running backup.sh by hand. Two at once would disturb each other.
    [ -z "$(find "$DEST" -maxdepth 1 -name '*.incomplete' -mmin -30)" ] || return 0
  fi

  # Backups appear in $DEST only when finished, so failed attempts do not pile up.
  rm -rf "$STAGING"
  if out=$(cd "$DIR" && ./backup.sh "$STAGING" 2>&1) && made=$(find "$STAGING" -maxdepth 1 -name '20*Z') && [ -n "$made" ]; then
    mv "$made" "$DEST/"
    rm -rf "$STAGING" "$WARNED"
    echo "$(date '+%Y-%m-%d %H:%M') Backup complete: $DEST/$(basename "$made")"
    echo "$DEST/$(basename "$made")" > "$RESULT"
    [ -z "$forced" ] || show_alert "Daily Bigcapital backups are on" \
      "This is a test. A window like this appears when there has been no good backup for $WARN_AFTER hours."
    return 0
  fi
  rm -rf "$STAGING"
  echo "$(date '+%Y-%m-%d %H:%M') NO BACKUP MADE. $(tr '\n' ' ' <<<"$out")"
  echo "failed" > "$RESULT"
  if [ $((now - last)) -ge $((WARN_AFTER * 3600)) ] && [ "$(cat "$WARNED" 2>/dev/null)" != "$(day "$now")" ]; then
    day "$now" > "$WARNED"
    show_alert "Bigcapital has no recent backup" \
      "Last good backup: $([ "$last" = 0 ] && echo none || day "$last"). Open Docker and start Bigcapital. It tries again every hour. Details: $LOG"
  fi
}

is_on() { launchctl print "gui/$UID/$LABEL" >/dev/null 2>&1; }
turn_off() {
  launchctl bootout "gui/$UID/$LABEL" 2>/dev/null || true
  for _ in 1 2 3 4 5 6 7 8 9 10; do is_on || return 0; sleep 1; done   # macOS finishes this in the background
  echo "macOS did not stop the old schedule. Restart the Mac and try again." >&2; return 1
}
xml() { sed -e 's/&/\&amp;/g' -e 's/</\&lt;/g' -e 's/>/\&gt;/g' <<<"$1"; }

install() {
  local docker result
  docker=$(command -v docker) || { echo "Docker was not found. Open Docker Desktop and try again." >&2; exit 1; }
  [ -f "$DIR/.env" ] && [ -f "$DIR/backup.sh" ] || { echo "Run this in your Bigcapital folder, next to .env and backup.sh." >&2; exit 1; }
  mkdir -p "$DEST" "$(dirname "$PLIST")"
  turn_off
  # launchd does not read the shell's profile, so tell it where docker is.
  cat > "$PLIST" <<END
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>Label</key><string>$LABEL</string>
  <key>ProgramArguments</key>
  <array><string>/bin/bash</string><string>$(xml "$DIR/daily-backup.sh")</string><string>run</string></array>
  <key>EnvironmentVariables</key>
  <dict><key>PATH</key><string>$(xml "$(dirname "$docker"):/usr/local/bin:/opt/homebrew/bin:/usr/bin:/bin:/usr/sbin:/sbin")</string></dict>
  <key>RunAtLoad</key><true/>
  <key>StartCalendarInterval</key><dict><key>Minute</key><integer>17</integer></dict>
  <key>AbandonProcessGroup</key><true/>
  <key>StandardOutPath</key><string>$(xml "$LOG")</string>
  <key>StandardErrorPath</key><string>$(xml "$LOG")</string>
</dict>
</plist>
END
  rm -f "$RESULT"; touch "$RUN_NOW"
  launchctl bootstrap "gui/$UID" "$PLIST"
  echo "Asking macOS to make a backup now, the way it will every day..."
  for i in $(seq 1 900); do
    [ ! -e "$RESULT" ] || break
    if [ "$i" = 30 ] && [ -e "$RUN_NOW" ]; then break; fi   # it never started
    sleep 1
  done
  result=$(cat "$RESULT" 2>/dev/null || true)
  if [ -d "$result" ]; then
    echo "DAILY BACKUP IS ON. First one: $result"
    echo "A test alert should be on your screen now, maybe behind other windows."
    echo "Without it you would not be warned about failed backups, so check that you can see it."
  else
    echo "DAILY BACKUP DID NOT WORK YET. Your books are not affected. The reason:" >&2
    if [ -e "$RUN_NOW" ]; then
      echo "  macOS did not start it. Check System Settings > General > Login Items & Extensions." >&2
    else
      echo "  $(tail -1 "$LOG" 2>/dev/null)" >&2
    fi
    echo "It stays on and tries again every hour. Fix the cause, then run this again to check." >&2
    exit 1
  fi
}

status() {
  local last
  if is_on; then echo "Schedule: ON"; else echo "Schedule: OFF. Turn it on with: ./daily-backup.sh install"; fi
  last=$(newest)
  if [ -n "$last" ]; then echo "Newest backup: $last, $(((now - $(made_at "$last")) / 3600)) hours old"; else echo "Newest backup: none"; fi
  echo "All backups: $(find "$DEST" -maxdepth 1 -type d -name '20*Z' 2>/dev/null | wc -l | tr -d ' '), $(du -sh "$DEST" 2>/dev/null | cut -f1)"
  [ ! -s "$LOG" ] || { echo "Last messages:"; tail -3 "$LOG"; }
}

[ "$(uname)" = Darwin ] || { echo "This is for macOS. On Linux, run backup.sh from cron." >&2; exit 1; }
case "${1:-}" in
  run) run ;;
  install) install ;;
  status) status ;;
  uninstall) turn_off; rm -f "$PLIST" "$RUN_NOW"; echo "Daily backup is OFF. Your backups are still in $DEST." ;;
  *) echo "Usage: ./daily-backup.sh install | status | uninstall" >&2; exit 1 ;;
esac
