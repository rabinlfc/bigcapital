import type { ModuleRef } from '@nestjs/core';
import type { Knex } from 'knex';
import { UnlinkAttachment } from './UnlinkAttachment';

const trx = {} as Knex.Transaction;

/**
 * Build the service with the given links stored for the record.
 */
function setup(links: { document?: { key: string } }[] = []) {
  const query = {
    where: jest.fn().mockReturnThis(),
    withGraphFetched: jest.fn().mockResolvedValue(links),
  };
  const service = new UnlinkAttachment({} as ModuleRef, jest.fn(), (() => ({
    query: () => query,
  })) as never);
  const unlink = jest.spyOn(service, 'unlink').mockResolvedValue();
  return { service, unlink };
}

/** Checks that the caller's transaction stays open until every file is removed. */
it('finishes each removal before starting the next and resolving', async () => {
  const { service, unlink } = setup();
  const steps: string[] = [];
  unlink.mockImplementation(async (key) => {
    steps.push(`start ${key}`);
    await new Promise((resolve) => setTimeout(resolve, 5));
    steps.push(`end ${key}`);
  });

  await service.bulkUnlink(['a', 'b'], 'Bill', 7, trx);
  expect(steps).toEqual(['start a', 'end a', 'start b', 'end b']);
  expect(unlink).toHaveBeenCalledWith('b', 'Bill', 7, trx);
});

/** Checks that the caller learns about a failure and can roll back. */
it('stops at the first removal that fails', async () => {
  const { service, unlink } = setup();
  unlink.mockRejectedValueOnce(new Error('deadlock'));

  await expect(service.bulkUnlink(['a', 'b'], 'Bill', 7, trx)).rejects.toThrow(
    'deadlock',
  );
  expect(unlink).toHaveBeenCalledTimes(1);
});

/** Checks that a link to a deleted document does not block edits and deletions. */
it('skips links whose document is gone', async () => {
  const { service, unlink } = setup([
    { document: { key: 'a' } },
    {},
    { document: { key: 'b' } },
  ]);

  await service.unlinkUnpresentedKeys(['a'], 'Bill', 7, trx);
  expect(unlink.mock.calls).toEqual([['b', 'Bill', 7, trx]]);

  unlink.mockClear();
  await service.unlinkAllModelKeys('Bill', 7, trx);
  expect(unlink.mock.calls.map(([key]) => key)).toEqual(['a', 'b']);
});
