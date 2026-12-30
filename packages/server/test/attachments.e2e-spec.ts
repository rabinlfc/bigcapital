import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request = require('supertest');
import { app, AuthorizationHeader, orgainzationId } from './init-app-test';
import { authHeaders, createServiceItem, createVendor } from './_utils/gl';

/** Sends an authorized upload request. */
const post = (path: string) =>
  request(app.getHttpServer()).post(path).set(authHeaders());

/** Sends an authorized read request. */
const get = (path: string) =>
  request(app.getHttpServer()).get(path).set(authHeaders());

describe('Attachments (e2e)', () => {
  it('/attachments/:id/presigned-url (GET)', async () => {
    const upload = await request(app.getHttpServer())
      .post('/attachments')
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .attach('file', Buffer.from('attachment test content'), {
        filename: 'test.txt',
        contentType: 'text/plain',
      });

    // Uploading requires an S3-compatible service which is not available in
    // every test environment, so skip when the upload cannot be performed.
    if (upload.status !== 200 || !upload.body?.data?.id) {
      return;
    }

    return request(app.getHttpServer())
      .get(`/attachments/${upload.body.data.id}/presigned-url`)
      .set('organization-id', orgainzationId)
      .set('Authorization', AuthorizationHeader)
      .expect(200);
  });

  /** Checks that the total of a scan is read once and then returned from the database. */
  it('/attachments/:id/total (GET)', async () => {
    const scan = join(
      __dirname,
      '../src/modules/Attachments/totals/__fixtures__/boxed-total.png',
    );
    const upload = await post('/attachments').attach(
      'file',
      readFileSync(scan),
      {
        filename: 'bill.png',
        contentType: 'image/png',
      },
    );
    // Same as above: there may be no storage to upload to.
    if (upload.status !== 200 || !upload.body?.data?.key) {
      return;
    }
    const total = `/attachments/${encodeURIComponent(upload.body.data.key)}/total`;
    const expected = { amount: 525.38, label: 'Invoice Total' };

    const read = await get(total).expect(200);
    expect(read.body).toEqual(expected);

    const stored = await get(total).expect(200);
    expect(stored.body).toEqual(expected);

    await get('/attachments/missing/total').expect(404);
  });

  /** Checks that an uploaded document can be attached to an existing bill. */
  it('/attachments/:id/link (POST)', async () => {
    const upload = await post('/attachments').attach(
      'file',
      Buffer.from('document'),
      { filename: 'bill.txt', contentType: 'text/plain' },
    );
    // Same as above: there may be no storage to upload to.
    if (upload.status !== 200 || !upload.body?.data?.key) {
      return;
    }
    const document = `/attachments/${encodeURIComponent(upload.body.data.key)}`;
    const bill = await post('/bills')
      .send({
        vendorId: await createVendor('USD'),
        billDate: '2034-01-01',
        dueDate: '2034-01-31',
        billNumber: `ATT-${Date.now()}`,
        branchId: 1,
        warehouseId: 1,
        open: true,
        entries: [
          {
            index: 1,
            itemId: await createServiceItem(),
            quantity: 1,
            rate: 10,
          },
        ],
      })
      .expect(201);
    const target = { modelRef: 'Bill', modelId: bill.body.id };

    await post(`${document}/link`)
      .send({ ...target, modelId: 'abc' })
      .expect(400);
    await post(`${document}/link`).send(target).expect(201);

    const links = await get(`${document}/links`).expect(200);
    expect(links.body).toMatchObject([
      { model_ref: 'Bill', model_id: bill.body.id },
    ]);
    const details = await get(`/bills/${bill.body.id}`).expect(200);
    expect(details.body.attachments).toHaveLength(1);

    // It can't be attached twice.
    await post(`${document}/link`).send(target).expect(400);
  });
});
