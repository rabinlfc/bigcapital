import request = require('supertest');
import { faker } from '@faker-js/faker';
import { app } from './init-app-test';
import {
  type AccountsByCode,
  createManualJournal,
  fetchAccountsByCode,
} from './_utils/balance-sheet';
import { authHeaders } from './_utils/gl';

interface Column {
  key: string;
  cell_index?: number;
  date_range?: { from_date: string; to_date: string };
  children?: Column[];
}

interface Row {
  id: string | number;
  cells: { key: string; value: string }[];
  children?: Row[];
}

/** Flattens the nested rows or columns. */
const flatten = <T extends { children?: T[] }>(nodes: T[]): T[] =>
  nodes.flatMap((node) => [node, ...flatten(node.children ?? [])]);

/** Reads the number of a formatted amount. */
const toNumber = (value: string) =>
  Number(value.replace(/[^\d.()-]/g, '').replace(/^\((.*)\)$/, '-$1')) || 0;

/** Sends an authorized read request in English. */
const get = (path: string, query: object = {}) =>
  request(app.getHttpServer())
    .get(path)
    .query(query)
    .set(authHeaders())
    .set('Accept-Language', 'en');

describe('Account Transactions report (e2e)', () => {
  let accounts: AccountsByCode;
  let parentId: number;
  let childId: number;

  /** Creates an expense account, under the parent if given. */
  const createAccount = async (parentAccountId?: number): Promise<number> => {
    const res = await request(app.getHttpServer())
      .post('/accounts')
      .set(authHeaders())
      .send({
        name: `Drill ${faker.string.alphanumeric(8)}`,
        code: faker.string.numeric(6),
        accountType: 'expense',
        currencyCode: 'USD',
        ...(parentAccountId && { parentAccountId }),
      });
    expect(res.status).toBe(201);
    return res.body.id;
  };

  /** Posts a journal that adds the amount to the account. */
  const post = (accountId: number, date: string, amount: number) =>
    createManualJournal(
      { ...accounts, target: { id: accountId, name: '', accountType: '' } },
      {
        date,
        entries:
          amount > 0
            ? [
                { code: 'target', debit: amount },
                { code: '10001', credit: amount },
              ]
            : [
                { code: '10001', debit: -amount },
                { code: 'target', credit: -amount },
              ],
      },
    );

  beforeAll(async () => {
    accounts = await fetchAccountsByCode();
    parentId = await createAccount();
    childId = await createAccount(parentId);

    // Around the first and last days of the months, quarters and years.
    const amounts: [string, number][] = [
      ['2030-12-31', 1.11],
      ['2031-01-14', 2.22],
      ['2031-01-15', 4.44],
      ['2031-01-31', 8.88],
      ['2031-03-20', 16.16],
      ['2031-11-10', 0.05],
      ['2031-12-31', 32.32],
      ['2032-01-14', 64.64],
      ['2032-01-15', 128.28],
      ['2032-01-30', 256.56],
      ['2032-01-31', -12.12],
      ['2032-02-29', 512.12],
      ['2032-03-20', 1024.24],
      ['2032-03-21', 2048.48],
    ];
    for (const [date, amount] of amounts) {
      await post(parentId, date, amount);
      await post(childId, date, amount * 10);
    }
  }, 60_000);

  it.each([
    ['total', undefined],
    ['date_periods', 'week'],
    ['date_periods', 'month'],
    ['date_periods', 'quarter'],
    ['date_periods', 'year'],
  ])(
    'adds up to every amount of the profit and loss sheet by %s %s',
    async (displayColumnsType, displayColumnsBy) => {
      const { body } = await get('/reports/profit-loss-sheet', {
        from_date: '2032-01-15',
        to_date: '2032-03-20',
        basis: 'accrual',
        display_columns_type: displayColumnsType,
        ...(displayColumnsBy && { display_columns_by: displayColumnsBy }),
        previous_period: true,
        previous_period_amount_change: true,
        previous_year: true,
        previous_year_percentage_change: true,
        percentage_income: true,
      })
        .set('Accept', 'application/json+table')
        .expect(200);

      const rows = flatten<Row>(body.table.rows);
      const columns = flatten<Column>(body.table.columns).filter(
        ({ children }) => !children?.length,
      );
      const amountColumns = columns.filter((column) => column.date_range);

      // Only the amounts can be traced, not the changes and percentages.
      expect(new Set(amountColumns.map(({ key }) => key))).toEqual(
        new Set(['total', 'previous_period', 'previous_year']),
      );
      const mismatches: object[] = [];
      let nonZero = 0;

      for (const accountId of [parentId, childId]) {
        const row = rows.find(({ id }) => Number(id) === accountId);

        // One at a time, parallel requests get reset by the test server.
        for (const { key, cell_index, date_range } of amountColumns) {
          const amount = toNumber(row.cells[cell_index].value);
          const report = await get('/reports/account-transactions', {
            account_id: accountId,
            basis: 'accrual',
            ...date_range,
          }).expect(200);
          const { total } = report.body;

          if (amount) nonZero++;
          if (total !== amount) {
            mismatches.push({ key, date_range, amount, total });
          }
        }
      }
      expect(mismatches).toEqual([]);
      expect(nonZero).toBeGreaterThan(4);
    },
    60_000,
  );

  it('lists the transactions of the sub-accounts from the newest', async () => {
    const { body } = await get('/reports/account-transactions', {
      account_id: parentId,
      from_date: '2032-01-30',
      to_date: '2032-01-31',
    }).expect(200);

    expect(body.account.id).toBe(parentId);
    expect(
      body.transactions.map(({ date, amount, transaction_type }) => [
        date,
        amount,
        transaction_type,
      ]),
    ).toEqual([
      ['2032-01-31', -121.2, 'Manual journal'],
      ['2032-01-31', -12.12, 'Manual journal'],
      ['2032-01-30', 2565.6, 'Manual journal'],
      ['2032-01-30', 256.56, 'Manual journal'],
    ]);
    expect(body.transactions[0]).toMatchObject({
      reference_type: 'Journal',
      formatted_amount: '-$121.20',
    });
    expect(body.total).toBe(2688.84);
    expect(body.formatted_total).toBe('$2,688.84');
  });

  it('validates the account and dates', async () => {
    const path = '/reports/account-transactions';
    await get(path).expect(400);
    await get(path, { account_id: 99999999 }).expect(404);
    await get(path, {
      account_id: parentId,
      from_date: '2032-02-01',
      to_date: '2032-01-01',
    }).expect(400);
  });
});
