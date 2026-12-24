import { createHmac, timingSafeEqual } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, readFile, rm } from 'node:fs/promises';
import { dirname, extname, resolve, sep } from 'node:path';
import { pipeline } from 'node:stream/promises';
import { NotFoundException } from '@nestjs/common';
import { fromBuffer } from 'file-type';
import * as mime from 'mime-types';
import { StorageEngine } from 'multer';
import {
  FileStorage,
  SIGNED_URL_EXPIRES_IN,
  SignedUrlOptions,
  StoredFile,
} from './FileStorage';

// The largest file stored in the local folder, in bytes (15MB).
export const LOCAL_MAX_FILE_SIZE = 15 * 1024 * 1024;

interface LocalFileStorageOptions {
  // Absolute path of the folder the files are stored in.
  rootPath: string;
  // Public url of the application, the signed urls start with it.
  baseUrl?: string;
  // Secret the urls are signed with.
  secret: string;
}

export interface SignedFileParams {
  key: string;
  expires: string;
  filename: string;
  // `inline` asks to render the file, anything else downloads it.
  disposition?: string;
  signature: string;
}

export class LocalFileStorage extends FileStorage {
  readonly maxFileSize = LOCAL_MAX_FILE_SIZE;

  constructor(private readonly options: LocalFileStorageOptions) {
    super();
  }

  createUploadEngine(generateKey: () => string): StorageEngine {
    return {
      _handleFile: (req, file, cb) => {
        this.write(() => generateKey() + fileExtension(file), file.stream).then(
          (stored) => cb(null, stored as Partial<Express.Multer.File>),
          (error) => cb(error),
        );
      },
      _removeFile: (req, file, cb) => {
        this.delete((file as Express.Multer.File & { key: string }).key).then(
          () => cb(null),
          (error) => cb(error),
        );
      },
    };
  }

  async get(key: string): Promise<StoredFile> {
    try {
      const body = await readFile(this.resolvePath(key));

      return { body, contentType: await detectContentType(body) };
    } catch (error) {
      if (error.code === 'ENOENT' || error.code === 'EISDIR') {
        throw new NotFoundException('The file is not found.');
      }
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolvePath(key), { force: true });
  }

  async getSignedUrl(
    key: string,
    { filename = '', inline = false }: SignedUrlOptions = {},
  ): Promise<string> {
    const expires = String(
      Math.floor(Date.now() / 1000) + SIGNED_URL_EXPIRES_IN,
    );
    const disposition = inline ? 'inline' : 'attachment';
    const signature = this.sign(key, expires, filename, disposition);
    const params = new URLSearchParams({
      key,
      expires,
      filename,
      disposition,
      signature,
    });
    const baseUrl = (this.options.baseUrl ?? '').replace(/\/+$/, '');

    return `${baseUrl}/api/local-files?${params}`;
  }

  /**
   * Whether the params come from `getSignedUrl` and have not expired.
   */
  verifySignedParams(params: SignedFileParams): boolean {
    const { key, expires, filename, signature } = params;
    const disposition = params.disposition ?? 'attachment';
    const values = [key, expires, filename, disposition, signature];

    if (!values.every((value) => typeof value === 'string')) {
      return false;
    }
    const expected = Buffer.from(
      this.sign(key, expires, filename, disposition),
    );
    const actual = Buffer.from(signature);

    return (
      expected.length === actual.length &&
      timingSafeEqual(expected, actual) &&
      Number(expires) >= Date.now() / 1000
    );
  }

  private async write(
    generateKey: () => string,
    stream: NodeJS.ReadableStream,
  ) {
    const key = generateKey();
    const path = this.resolvePath(key);

    await mkdir(dirname(path), { recursive: true });
    const output = createWriteStream(path, { flags: 'wx', mode: 0o600 });

    try {
      await pipeline(stream, output);
    } catch (error) {
      // The file of an already existing key isn't ours to remove.
      if (error.code !== 'EEXIST') {
        await rm(path, { force: true });
      }
      throw error;
    }
    return { key, size: output.bytesWritten };
  }

  private sign(
    key: string,
    expires: string,
    filename: string,
    disposition: string,
  ): string {
    return createHmac('sha256', this.options.secret)
      .update(
        JSON.stringify(['local-files', key, expires, filename, disposition]),
      )
      .digest('hex');
  }

  /**
   * Resolves the path of the given key, keys can't point outside the folder.
   */
  private resolvePath(key: string): string {
    const rootPath = resolve(this.options.rootPath);
    const path = resolve(rootPath, key);

    if (!path.startsWith(rootPath + sep)) {
      throw new NotFoundException('The file is not found.');
    }
    return path;
  }
}

/**
 * The extension the file is stored with, so it opens from the folder as is. Taken
 * from the original name, or the type the client sent when the name has none.
 */
function fileExtension(file: Express.Multer.File): string {
  const extension = extname(file.originalname ?? '').toLowerCase();

  if (/^\.[a-z0-9]{1,10}$/.test(extension)) {
    return extension;
  }
  const fallback = mime.extension(file.mimetype ?? '');

  return fallback ? `.${fallback}` : '';
}

/**
 * Detects the type from the content, the type the client sent isn't trusted.
 */
async function detectContentType(body: Buffer): Promise<string | undefined> {
  const detected = await fromBuffer(body);

  // SVG has no magic number, so it's either undetected or detected as XML.
  if (!detected || detected.mime === 'application/xml') {
    const head = body.subarray(0, 1024).toString('utf8');

    if (
      /^\s*(<\?xml[^>]*>\s*)?(<!--[\s\S]*?-->\s*)*(<!DOCTYPE svg[^>]*>\s*)?<svg[\s>]/i.test(
        head,
      )
    ) {
      return 'image/svg+xml';
    }
  }
  return detected?.mime;
}
