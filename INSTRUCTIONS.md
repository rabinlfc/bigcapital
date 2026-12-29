# Running, backing up and restoring Bigcapital

These instructions are for your own production build. Run every command in your
`bigcapital-own` folder, with Docker Desktop open. They do not cover the old
development setup, whose data is stored separately.

## Start and stop

Start it, also after the computer or Docker restarts (it does not come back by
itself):

```bash
docker compose up -d
```

Open <http://localhost> and log in. The first minute can show an error while the
server starts.

Check that everything is running:

```bash
docker compose ps
```

Stop it:

```bash
docker compose stop
```

> **Never run `docker compose down -v` or `docker volume prune`.** They delete
> your books and attachments.

## Back up

Bigcapital must be running. Files kept in Garage are unavailable for a few seconds.

```bash
./backup.sh ~/bigcapital-backups
```

It worked only if the last line starts with `Backup complete`. If it says
`BACKUP FAILED`, do not use that backup.

Always make one before an update, even if daily backups are on.

### Daily backups on a Mac

Turn them on once. This makes a backup right away to prove that it works, and
shows a test alert:

```bash
./daily-backup.sh install
```

It then makes one backup a day, after 8 pm. If the Mac is asleep or Docker is
closed at that time, it catches up later. You must be logged in to the Mac.

After 48 hours without a good backup, an alert appears on your screen. Check from
time to time that it still works:

```bash
./daily-backup.sh status
```

Turn it on again if you move the `bigcapital-own` folder or set up a new Mac. To
turn it off, run `./daily-backup.sh uninstall`.

Old backups are never deleted for you. To free space, move old dated folders to
the Trash yourself, and keep at least the last few weeks.

### Keep a copy somewhere else

A backup on the same computer is lost with the computer, also a daily one. Copy
the newest dated folder to an encrypted external drive regularly. It contains
your passwords, so do not put it in email or an unencrypted cloud folder.

## Where things are stored

| What                   | Where                                                    |
| ---------------------- | -------------------------------------------------------- |
| Backups                | `~/bigcapital-backups`, one folder per backup            |
| Your books             | Docker volume `bigcapital_prod_mysql`                    |
| Your attachments       | `local-files` in the `bigcapital-own` folder             |
| Files kept in Garage   | Docker volume `bigcapital_prod_garage`                   |
| Settings and passwords | `.env` in the `bigcapital-own` folder (hidden in Finder) |

A backup folder is named after its date and time in UTC, for example
`20261229T192341Z`. It holds the books of all companies, the attachments, and
your settings and passwords. To see the folders in Finder, choose Go > Go to
Folder and enter `~/bigcapital-backups`.

Attachments are in `local-files.tar.gz` inside the backup folder. Backups without
that file were made before it was added: they do not contain `local-files`, so
never delete that folder because you have one of them.

## Restore on this computer

Restoring replaces everything with the backup, so anything entered after that
backup is lost. Attachment files added since then stay in `local-files`, but the
restored books do not show them. Use one Terminal window for all steps.

1. Choose the newest backup:

   ```bash
   BACKUP=$(ls -d ~/bigcapital-backups/*Z | tail -1); echo "$BACKUP"
   ```

   If the problem is older than that backup, choose an earlier one by its name,
   for example `BACKUP=~/bigcapital-backups/20261229T192341Z`.

2. If Bigcapital still runs, save its current state too. This does not change
   your choice from step 1.

   ```bash
   ./backup.sh ~/bigcapital-backups
   ```

3. Restore, and type `RESTORE` when asked:

   ```bash
   ./restore.sh "$BACKUP"
   ```

4. It must say `Data restored`. It then lists recurring invoices that are due.
   Those are created, and emailed if set to, within 10 minutes of starting.

5. Start Bigcapital:

   ```bash
   docker compose up -d
   ```

6. Log in and compare a few balances and recent invoices with what you expect.

## Restore on a new computer

You need a copy of a backup folder. Without one, your books cannot be recovered.
Use one Terminal window for all steps.

1. Install [Docker Desktop](https://www.docker.com/products/docker-desktop/) and
   [Git](https://git-scm.com/downloads). In Docker Desktop, open Settings >
   Resources and set the memory to at least 8 GB.

2. Create a `bigcapital-backups` folder in your home folder, and copy the dated
   backup folder into it.

3. Download the app:

   ```bash
   git clone https://github.com/rabinlfc/bigcapital.git bigcapital-own && cd bigcapital-own
   ```

4. Choose the backup and take your settings and passwords from it. Extract only
   `.env`, because the other saved files can be older than the app:

   ```bash
   BACKUP=$(ls -d ~/bigcapital-backups/*Z | tail -1); echo "$BACKUP"
   tar -xzf "$BACKUP/config.tar.gz" .env
   ```

5. Build the app. This can take a while:

   ```bash
   docker compose build webapp && docker compose build && echo "BUILD OK"
   ```

6. When it says `BUILD OK`, follow steps 3 to 6 of
   [Restore on this computer](#restore-on-this-computer).

Then stop using the old computer. Two running copies would each create and email
your recurring invoices.

## Update after changing the code

Make a backup first. Then:

```bash
git pull && docker compose build webapp && docker compose build && docker compose run --rm database_migration && docker compose up -d
```

If the build or the migration fails, the version you had keeps running.

## If something goes wrong

| Message                                     | What to do                                                                                   |
| ------------------------------------------- | -------------------------------------------------------------------------------------------- |
| `bigcapital-mysql is not running`           | Start Bigcapital, then try again.                                                            |
| `running from …` or `started from …`        | You are in the wrong folder. Go to the one it names.                                         |
| `Backup is damaged`                         | Nothing was changed. Use another backup.                                                     |
| `lacks migrations this backup already has`  | Nothing was changed. The app is older than the backup: run `git pull`, build, and try again. |
| `RESTORE FAILED`                            | Do not start Bigcapital. Fix the cause it shows, then run the restore again.                 |
| `heap out of memory` or `Killed` in a build | Give Docker at least 8 GB of memory, then build again.                                       |

For anything else, look at the last messages from the server:

```bash
docker compose logs --tail 50 server
```
