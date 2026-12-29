import { mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import request = require('supertest');
import * as XLSX from 'xlsx';
import { faker } from '@faker-js/faker';
import { app, AuthorizationHeader, orgainzationId } from './init-app-test';
import { authHeaders } from './_utils/gl';
import { post } from './_utils/reconciliation';

/** Sends an authorized read request. */
const get = (path: string) =>
  request(app.getHttpServer()).get(path).set(authHeaders());

/**
 * Imports the rows into the resource, with the columns named `group.field` or `field`.
 */
async function importRows(resource: string, rows: Record<string, unknown>[]) {
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows));
  const file = XLSX.write(workbook, { type: 'buffer', bookType: 'xlsx' });

  const upload = await request(app.getHttpServer())
    .post('/import/file')
    .set(authHeaders())
    .field('resource', resource)
    .attach('file', file, {
      filename: 'rows.xlsx',
      contentType:
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    })
    .expect(200);
  const path = `/import/${upload.body.import.import_id}`;

  const mapping = Object.keys(rows[0]).map((from) => {
    const [to, group] = from.split('.').reverse();
    return { from, to, group };
  });
  await post(`${path}/mapping`, { mapping }).expect(200);
  return (await post(`${path}/import`, {}).expect(201)).body;
}

describe('Import (e2e)', () => {
  // Only the server's entry point sets the folder of the uploaded sheets.
  const staticDir = mkdtempSync(join(tmpdir(), 'import-e2e-'));

  beforeAll(() => {
    mkdirSync(join(staticDir, 'imports'));
    global.__static_dirname = staticDir;
  });

  afterAll(() => rmSync(staticDir, { recursive: true }));

  it('/import/sample (GET)', () => {
    return request(app.getHttpServer())
      .get('/import/sample')
      .query({ resource: 'items', format: 'csv' })
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .expect(200);
  });

  /** Checks that a payment finds the bill of its own vendor. */
  it('imports payments of bills that share a number between vendors', async () => {
    const id = faker.string.alphanumeric(8);
    const billNumber = `B-${id}`;
    const item = await post('/items', {
      name: `Item ${id}`,
      type: 'service',
      purchasable: true,
      costAccountId: 1019,
    }).expect(201);

    const vendors = [`First ${id}`, `Second ${id}`];
    const billIds: number[] = [];
    for (const displayName of vendors) {
      const vendor = await post('/vendors', { displayName }).expect(201);
      const bill = await post('/bills', {
        vendorId: vendor.body.id,
        billNumber,
        billDate: '2024-01-01',
        dueDate: '2024-02-01',
        branchId: 1,
        warehouseId: 1,
        open: true,
        entries: [{ index: 1, itemId: item.body.id, quantity: 1, rate: 100 }],
      }).expect(201);
      billIds.push(bill.body.id);
    }

    const result = await importRows(
      'BillPayment',
      vendors.map((vendorId, index) => ({
        // The vendor applies even if its column comes after the bill.
        'entries.billId': billNumber,
        'entries.paymentAmount': [40, 70][index],
        payment_date: '2024-01-02',
        paymentNumber: `P-${id}-${index}`,
        paymentAccountId: 'Bank Account',
        vendorId,
      })),
    );
    expect(result).toMatchObject({ created_count: 2, errors_count: 0 });

    const dueAmounts = await Promise.all(
      billIds.map(
        async (billId) =>
          (await get(`/bills/${billId}`).expect(200)).body.due_amount,
      ),
    );
    expect(dueAmounts).toEqual([60, 30]);
  });
});
