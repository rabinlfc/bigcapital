import { Knex } from 'knex';

const CONNECTION_ERROR_CODES = [
  'ECONNREFUSED',
  'ECONNRESET',
  'EHOSTUNREACH',
  'ENOTFOUND',
  'EAI_AGAIN',
  'ETIMEDOUT',
  'PROTOCOL_CONNECTION_LOST',
];
const DATABASE_WAIT_MS = 2 * 60 * 1000;
const DATABASE_RETRY_MS = 2 * 1000;
const LOCK_WAIT_SECONDS = 15 * 60;
const LOCK_POLL_SECONDS = 10;

export interface MigrationResult {
  batchNo: number;
  log: string[];
  /** Set when the schema is newer than this build; names the unknown migrations. */
  aheadReason?: string;
}

/** Waits until the database accepts connections; rethrows any other error immediately. */
export async function waitForDatabase(
  knex: Knex,
  timeoutMs = DATABASE_WAIT_MS,
  retryMs = DATABASE_RETRY_MS,
): Promise<void> {
  const deadline = Date.now() + timeoutMs;

  for (;;) {
    try {
      await knex.raw('SELECT 1');
      return;
    } catch (error) {
      if (
        !CONNECTION_ERROR_CODES.includes(error.code) ||
        Date.now() >= deadline
      ) {
        throw error;
      }
      console.log(`Waiting for the database (${error.code})...`);
      await new Promise((resolve) => setTimeout(resolve, retryMs));
    }
  }
}

/**
 * Runs the callback while holding a server-wide advisory lock, so only one
 * replica migrates at a time. The database releases the lock by itself when the
 * connection drops, so a killed process never leaves it behind.
 */
export async function withMigrationLock<T>(
  sysKnex: Knex,
  callback: () => Promise<T>,
  waitSeconds = LOCK_WAIT_SECONDS,
): Promise<T> {
  // The lock belongs to a connection, so pin one instead of using the pool.
  const connection = await sysKnex.client.acquireConnection();
  const database = sysKnex.client.config.connection.database;
  // MySQL limits lock names to 64 characters.
  const lockName = `bigcapital_migrations:${database}`.slice(0, 64);
  const deadline = Date.now() + waitSeconds * 1000;

  try {
    for (;;) {
      const [rows] = await sysKnex
        .raw('SELECT GET_LOCK(?, ?) AS acquired', [
          lockName,
          Math.min(LOCK_POLL_SECONDS, waitSeconds),
        ])
        .connection(connection);

      if (rows[0].acquired === 1) break;
      if (Date.now() >= deadline) {
        throw new Error(
          `Another process has been running migrations for over ${waitSeconds} seconds.`,
        );
      }
      console.log('Waiting for another process to finish the migrations...');
    }
    try {
      return await callback();
    } finally {
      await sysKnex
        .raw('SELECT RELEASE_LOCK(?)', [lockName])
        .connection(connection);
    }
  } finally {
    await sysKnex.client.releaseConnection(connection);
  }
}

/**
 * Applies the pending migrations of one database. A database that is only ahead
 * of this build (an older image restarted after a newer one migrated) is left
 * alone, whereas knex would reject it as corrupt and block the restart. When it
 * is ahead and also has pending migrations the histories diverged, so knex's
 * error is kept.
 */
export async function migrateToLatest(knex: Knex): Promise<MigrationResult> {
  try {
    const [, pending] = await knex.migrate.list();
    if (pending.length === 0) return { batchNo: 0, log: [] };
  } catch (error) {
    const [, pending] = await knex.migrate.list({
      disableMigrationsListValidation: true,
    });
    if (pending.length > 0) throw error;
    return { batchNo: 0, log: [], aheadReason: error.message };
  }

  try {
    const [batchNo, log] = await knex.migrate.latest();
    return { batchNo, log };
  } catch (error) {
    if (error.name === 'MigrationLocked') {
      error.message +=
        '. Either another migration is running, or one was killed halfway: ' +
        'check the schema, then set `is_locked` to 0 in `knex_migrations_lock`.';
    } else {
      // The lock is ours, but knex fails to release it: it still applies the
      // upper-case mappers here and updates `KNEX_MIGRATIONS_LOCK`, which does
      // not exist where table names are case-sensitive. Left locked, even a
      // release that fixes the migration could not be applied.
      await knex.migrate.forceFreeMigrationsLock().catch((unlockError) => {
        console.error(`Could not release the lock: ${unlockError.message}`);
      });
    }
    throw error;
  }
}
