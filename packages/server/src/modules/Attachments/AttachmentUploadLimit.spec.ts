import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { MODULE_METADATA } from '@nestjs/common/constants';
import * as express from 'express';
import * as multer from 'multer';
import * as request from 'supertest';
import { MULTER_MODULE_OPTIONS } from '@/common/constants/files.constants';
import {
  LOCAL_MAX_FILE_SIZE,
  LocalFileStorage,
} from '../FileStorage/LocalFileStorage';
import { AttachmentsModule } from './Attachment.module';

/** Uploads through multer with the module's actual options. */
describe('Attachments upload limit of the local storage', () => {
  let rootPath: string;
  let app: express.Express;

  beforeEach(async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'attachments-'));
    const provider = Reflect.getMetadata(
      MODULE_METADATA.PROVIDERS,
      AttachmentsModule,
    ).find((item) => item.provide === MULTER_MODULE_OPTIONS);
    const options = provider.useFactory(
      new LocalFileStorage({ rootPath, secret: 'secret' }),
      { get: () => 'organization' },
    );
    app = express();
    app.post('/', multer(options).single('file'), (req, res) => {
      res.json({ size: req.file.size });
    });
    app.use((error, req, res, _next) => {
      res.status(413).json({ code: error.code });
    });
  });

  afterEach(() => rm(rootPath, { recursive: true, force: true }));

  const upload = (size: number) =>
    request(app).post('/').attach('file', Buffer.alloc(size), 'bill.pdf');

  it('accepts files up to 15MB', async () => {
    expect(LOCAL_MAX_FILE_SIZE).toBe(15 * 1024 * 1024);

    const response = await upload(LOCAL_MAX_FILE_SIZE);

    expect(response.status).toBe(200);
    expect(response.body.size).toBe(LOCAL_MAX_FILE_SIZE);
  });

  it('rejects larger files and leaves nothing behind', async () => {
    const response = await upload(LOCAL_MAX_FILE_SIZE + 1);

    expect(response.status).toBe(413);
    expect(response.body.code).toBe('LIMIT_FILE_SIZE');
    expect(await readdir(join(rootPath, 'organization'))).toEqual([]);
  });
});
