# Running Bigcapital locally

Notes for this machine. All commands run from the repository root.

## Quick start (already set up)

Start the services:

```bash
docker compose up -d mariadb redis gotenberg
```

Start the API in one terminal:

```bash
nvm use
BASE_URL=http://localhost:4001 pnpm dev:server
```

Start the web app in a second terminal:

```bash
nvm use
pnpm dev:webapp
```

Open <http://localhost:4001>. Press `Ctrl+C` in each terminal to stop.

Cloudflare is not needed. `BASE_URL=...` makes attachment links use localhost for this run, in place of the public address in `.env`. To make that permanent, set `BASE_URL=http://localhost:4001` in `.env`. Either way, links in emails sent from the app will only work on this machine.

Passkeys and security keys registered on the public address do not work on localhost.

| What | Address | Set in |
| --- | --- | --- |
| Web app | <http://localhost:4001> | `PORT` in `packages/webapp/.env` |
| API | <http://localhost:3001/api> | `PORT` in `.env` |
| API docs | <http://localhost:3001/swagger> | |
| MariaDB | `localhost:3306` | `docker-compose.yml` |
| Redis | `localhost:6379` | `docker-compose.yml` |
| Gotenberg (PDFs) | `localhost:9000` | `docker-compose.yml` |

Two Docker services are optional:

- `clickhouse` is only used when `CLICKHOUSE_ENABLED=true`. It is currently `false`.
- `garage` is only used for S3 file storage. It needs `GARAGE_RPC_SECRET`, and keeps restarting without it. To stop it: `docker compose stop garage`.

## Optional: public access with Cloudflare

Only needed to open the app from outside this machine at <https://accounting.simrik.info>:

```bash
pnpm dev:all
```

This starts the API, the web app and the `mailflare` tunnel, skipping any that are already running. It uses the public `BASE_URL` from `.env`, so stop an API started with the localhost address first.

## First-time setup

You need Node.js 22, pnpm 9 and Docker.

1. Install the dependencies:

   ```bash
   nvm install
   npm install --global pnpm@9
   pnpm install
   ```

2. Create `.env`. **Skip this if it exists: copying over it loses your settings.**

   ```bash
   cp -n .env.example .env
   ```

   Then set these values:

   ```bash
   APP_JWT_SECRET=        # openssl rand -base64 48
   PORT=3001
   BASE_URL=http://localhost:4001
   GOTENBERG_DOCS_URL=http://host.docker.internal:3001/public/
   ```

   `BASE_URL` is the start of every attachment link, so it must be an address your browser can reach.

3. Create `packages/webapp/.env`:

   ```bash
   VITE_API_PROXY_TARGET=http://localhost:3001
   PORT=4001
   ```

4. Start the services, build, and create the system database tables:

   ```bash
   docker compose up -d mariadb redis gotenberg
   pnpm build:shared
   pnpm build:server
   pnpm system:migrate:latest
   ```

5. Start the app as in [Quick start](#quick-start-already-set-up) and sign up. Sign-up needs `SIGNUP_DISABLED=false`. It is currently `true` here.

## After pulling changes

```bash
pnpm install
pnpm build:shared
pnpm system:migrate:latest
pnpm tenants:migrate:latest
```

## Where data is saved

| Data | Location | Keep? |
| --- | --- | --- |
| Uploaded documents and attachments | `local-files/<organization id>/` | **Yes** |
| Accounting data, users, and document names and links | Docker volume `bigcapital_dev_mysql` | **Yes** |
| Settings and secrets | `.env`, `packages/webapp/.env` | **Yes** |
| Job queues and cache | Docker volume `bigcapital_dev_redis` | Usually not |
| Analytics, when enabled | Docker volume `bigcapital_dev_clickhouse` | No, it is copied from MariaDB |
| S3 files, when Garage is used | Docker volume `bigcapital_dev_garage` | Only if you use Garage |
| Spreadsheets being imported | `packages/server/static/imports/` | No, temporary |
| HTML pages being turned into PDFs | `packages/server/public/pdf/` | No, removed after each PDF |
| Build output | `dist/` in each package | No, rebuilt |

### Uploaded files

- Each file is saved under a random ID, not its original name: `local-files/<organization id>/<random id>.pdf`. Older files may have no extension.
- The original name and what the file is attached to are in the organization's database, in the `documents` and `document_links` tables. **The files and the database must be backed up together.**
- The size limit is 15 MB per file.
- Git ignores `local-files/`, so it is not backed up by pushing the repository.

To find a file on disk, look up its `key` (the path inside `local-files/`):

```sql
SELECT `key`, origin_name, created_at FROM documents ORDER BY id DESC LIMIT 20;
```

### Changing where files are saved

Set these in `.env` and restart the API:

| Setting | Effect |
| --- | --- |
| `FILE_STORAGE_DRIVER=` (empty) | Uses S3 if `S3_ACCESS_KEY_ID` is set, otherwise the local folder. This is the current setup. |
| `FILE_STORAGE_DRIVER=local` | Always uses the local folder. |
| `FILE_STORAGE_DRIVER=s3` | Always uses S3 or Garage. |
| `LOCAL_FILES_PATH=/some/folder` | Changes the local folder. Relative paths start at the repository root. |

Changing these does not move existing files. Copy them to the new location yourself, or old attachments will not open.

### Databases

- `bigcapital_system` holds users and organizations.
- `bigcapital_tenant_<organization id>` holds one organization's accounting data.

## Backing up

```bash
mkdir -p ~/bigcapital-backup
docker compose exec -T mariadb sh -c 'exec mysqldump -uroot -p"$MYSQL_ROOT_PASSWORD" --single-transaction --all-databases' > ~/bigcapital-backup/database.sql
cp -R local-files ~/bigcapital-backup/
cp .env ~/bigcapital-backup/root.env
cp packages/webapp/.env ~/bigcapital-backup/webapp.env
```

The backup contains secrets and financial data, so keep it private.

**`docker compose down -v` deletes the database.** Use `docker compose stop` or `docker compose down` to stop the services and keep the data.

## Troubleshooting

- **PDFs fail:** check that Gotenberg is running (`docker compose up -d gotenberg`) and that the port in `GOTENBERG_DOCS_URL` matches the API port.
- **Attachments do not open:** start the API with `BASE_URL=http://localhost:4001`, as in the quick start, then reload the page to get new links.
- **A setting has no effect:** `packages/server/.env`, if it exists, overrides the root `.env`. Restart the API after a change.
- **A port is in use:** `lsof -nP -iTCP:3001 -sTCP:LISTEN` shows what is using it.
