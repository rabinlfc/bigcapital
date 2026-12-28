import {
  migrateToLatest,
  waitForDatabase,
  withMigrationLock,
} from './migrations';

const corrupt = new Error('The migration directory is corrupt: c.js');

/** Builds a knex stand-in whose strict listing fails when `ahead` is set. */
const fakeKnex = ({ ahead = false, pending = [] as object[] }) => {
  const latest = jest.fn().mockResolvedValue([2, ['b.js']]);
  const list = jest.fn(async (config?: object) => {
    if (ahead && !config) throw corrupt;
    return [[], pending];
  });
  const forceFreeMigrationsLock = jest.fn().mockResolvedValue(undefined);
  return {
    knex: { migrate: { list, latest, forceFreeMigrationsLock } } as any,
    latest,
    forceFreeMigrationsLock,
  };
};

describe('migrateToLatest', () => {
  it('applies the pending migrations', async () => {
    const { knex } = fakeKnex({ pending: [{ file: 'b.js' }] });
    expect(await migrateToLatest(knex)).toEqual({ batchNo: 2, log: ['b.js'] });
  });

  it('does not take the knex lock when nothing is pending', async () => {
    const { knex, latest } = fakeKnex({});
    expect((await migrateToLatest(knex)).log).toEqual([]);
    expect(latest).not.toHaveBeenCalled();
  });

  it('accepts a schema that is only newer than the code', async () => {
    const { knex, latest } = fakeKnex({ ahead: true });
    expect((await migrateToLatest(knex)).aheadReason).toBe(corrupt.message);
    expect(latest).not.toHaveBeenCalled();
  });

  it('rejects a diverged migration history', async () => {
    const { knex, latest } = fakeKnex({ ahead: true, pending: [{}] });
    await expect(migrateToLatest(knex)).rejects.toBe(corrupt);
    expect(latest).not.toHaveBeenCalled();
  });
});

describe('migrateToLatest failures', () => {
  it('releases its own lock when a migration fails', async () => {
    const { knex, latest, forceFreeMigrationsLock } = fakeKnex({
      pending: [{}],
    });
    latest.mockRejectedValue(new Error('bad migration'));
    await expect(migrateToLatest(knex)).rejects.toThrow('bad migration');
    expect(forceFreeMigrationsLock).toHaveBeenCalled();
  });

  it('never releases a lock held by another process', async () => {
    const { knex, latest, forceFreeMigrationsLock } = fakeKnex({
      pending: [{}],
    });
    const locked = Object.assign(new Error('already locked'), {
      name: 'MigrationLocked',
    });
    latest.mockRejectedValue(locked);
    await expect(migrateToLatest(knex)).rejects.toThrow('is_locked');
    expect(forceFreeMigrationsLock).not.toHaveBeenCalled();
  });
});

describe('waitForDatabase', () => {
  it('retries refused connections but not other errors', async () => {
    const raw = jest
      .fn()
      .mockRejectedValueOnce({ code: 'ECONNREFUSED' })
      .mockRejectedValueOnce({ code: 'ER_ACCESS_DENIED_ERROR' });
    await expect(waitForDatabase({ raw } as any, 1000, 1)).rejects.toEqual({
      code: 'ER_ACCESS_DENIED_ERROR',
    });
    expect(raw).toHaveBeenCalledTimes(2);
  });
});

describe('withMigrationLock', () => {
  /** Builds a knex stand-in whose GET_LOCK returns the given result. */
  const lockKnex = (acquired: number) => {
    const connection = jest.fn().mockResolvedValue([[{ acquired }]]);
    const releaseConnection = jest.fn();
    const knex = {
      raw: jest.fn(() => ({ connection })),
      client: {
        acquireConnection: async () => ({}),
        releaseConnection,
        config: { connection: { database: 'system' } },
      },
    } as any;
    return { knex, releaseConnection };
  };

  it('releases the lock and connection when the callback fails', async () => {
    const { knex, releaseConnection } = lockKnex(1);
    const failure = new Error('failed');
    await expect(
      withMigrationLock(knex, () => Promise.reject(failure)),
    ).rejects.toBe(failure);
    expect(knex.raw).toHaveBeenLastCalledWith('SELECT RELEASE_LOCK(?)', [
      'bigcapital_migrations:system',
    ]);
    expect(releaseConnection).toHaveBeenCalled();
  });

  it('does not run the callback when the lock is never acquired', async () => {
    const callback = jest.fn();
    await expect(
      withMigrationLock(lockKnex(0).knex, callback, 0),
    ).rejects.toThrow('Another process');
    expect(callback).not.toHaveBeenCalled();
  });
});
