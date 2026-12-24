import { mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Readable } from 'node:stream';
import { LocalFileStorage, SignedFileParams } from './LocalFileStorage';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);

describe('LocalFileStorage', () => {
  let rootPath: string;
  let storage: LocalFileStorage;

  const upload = (
    key: string,
    stream: Readable,
    file: { originalname?: string; mimetype?: string } = {},
  ): Promise<{ key: string; size: number }> =>
    new Promise((resolve, reject) =>
      storage
        .createUploadEngine(() => key)
        ._handleFile({} as any, { ...file, stream } as any, (error, info) =>
          error ? reject(error) : resolve(info as any),
        ),
    );

  const signedParams = async (
    key: string,
    filename?: string,
  ): Promise<SignedFileParams> => {
    const url = new URL(await storage.getSignedUrl(key, { filename }));

    return Object.fromEntries(url.searchParams) as any;
  };

  beforeEach(async () => {
    rootPath = await mkdtemp(join(tmpdir(), 'local-files-'));
    storage = new LocalFileStorage({
      rootPath,
      baseUrl: 'https://books.example.com/',
      secret: 'secret',
    });
  });

  afterEach(async () => {
    jest.useRealTimers();
    await rm(rootPath, { recursive: true, force: true });
  });

  it('stores, reads and deletes a file', async () => {
    const stored = await upload('org/file', Readable.from([PNG]));

    expect(stored).toEqual({ key: 'org/file', size: PNG.length });
    expect(await readFile(join(rootPath, 'org/file'))).toEqual(PNG);
    expect(await storage.get('org/file')).toEqual({
      body: PNG,
      contentType: 'image/png',
    });

    await storage.delete('org/file');
    await expect(storage.get('org/file')).rejects.toThrow('not found');
    await expect(storage.delete('org/file')).resolves.toBeUndefined();
  });

  it.each([
    ['Bill.PDF', 'application/pdf', '.pdf'],
    ['bank.statement.csv', 'application/vnd.ms-excel', '.csv'],
    ['scan', 'image/png', '.png'],
    ['bill.p/../../df', 'application/pdf', '.pdf'],
    ['unknown', '', ''],
  ])(
    'stores "%s" of type "%s" with the extension "%s"',
    async (originalname, mimetype, extension) => {
      const stored = await upload('org/file', Readable.from([PNG]), {
        originalname,
        mimetype,
      });

      expect(stored.key).toBe(`org/file${extension}`);
      expect(await readdir(join(rootPath, 'org'))).toEqual([
        `file${extension}`,
      ]);
      expect((await storage.get(stored.key)).body).toEqual(PNG);
    },
  );

  it('leaves no partial file when the upload fails', async () => {
    const broken = Readable.from(
      (async function* () {
        yield Buffer.from('part');
        throw new Error('connection lost');
      })(),
    );
    await expect(upload('org/file', broken)).rejects.toThrow('connection lost');
    expect(await readdir(join(rootPath, 'org'))).toEqual([]);
  });

  it('does not replace an existing file', async () => {
    await upload('org/file', Readable.from([PNG]));

    await expect(
      upload('org/file', Readable.from([Buffer.from('other')])),
    ).rejects.toThrow('EEXIST');
    expect(await readFile(join(rootPath, 'org/file'))).toEqual(PNG);
  });

  it('detects SVG, and leaves HTML without a type', async () => {
    await writeFile(
      join(rootPath, 'svg'),
      '<?xml version="1.0"?>\n<svg></svg>',
    );
    await writeFile(join(rootPath, 'html'), '<html><svg></svg></html>');

    expect((await storage.get('svg')).contentType).toBe('image/svg+xml');
    expect((await storage.get('html')).contentType).toBeUndefined();
  });

  it.each(['../outside', '/etc/hosts', 'org/../../outside', '', '.'])(
    'rejects the key "%s" that is outside the folder',
    async (key) => {
      await expect(storage.get(key)).rejects.toThrow('not found');
      await expect(storage.delete(key)).rejects.toThrow('not found');
      await expect(upload(key, Readable.from([PNG]))).rejects.toThrow(
        'not found',
      );
    },
  );

  it('signs urls that can not be changed', async () => {
    const url = await storage.getSignedUrl('org/file');
    const params = await signedParams('org/file', 'Réçu "1".pdf');

    expect(url).toMatch(/^https:\/\/books\.example\.com\/api\/local-files\?/);
    expect(storage.verifySignedParams(params)).toBe(true);

    for (const change of [
      { key: 'other/file' },
      { filename: 'other.pdf' },
      { disposition: 'inline' },
      { expires: String(Number(params.expires) + 1) },
      { signature: 'x' },
      { signature: undefined },
      { key: ['org/file'] as any },
    ]) {
      expect(storage.verifySignedParams({ ...params, ...change })).toBe(false);
    }
  });

  it('signs the inline disposition into the url', async () => {
    const url = new URL(
      await storage.getSignedUrl('org/file', {
        filename: 'a.pdf',
        inline: true,
      }),
    );
    const params = Object.fromEntries(url.searchParams) as any;

    expect(params.disposition).toBe('inline');
    expect(storage.verifySignedParams(params)).toBe(true);
    expect(
      storage.verifySignedParams({ ...params, disposition: 'attachment' }),
    ).toBe(false);
  });

  it('expires the signed urls', async () => {
    const params = await signedParams('org/file');

    jest.useFakeTimers({ now: Date.now() + 301_000 });
    expect(storage.verifySignedParams(params)).toBe(false);
  });
});
