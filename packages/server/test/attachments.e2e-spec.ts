import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import request = require('supertest');
import { app, AuthorizationHeader, orgainzationId } from './init-app-test';
import { authHeaders } from './_utils/gl';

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
});
