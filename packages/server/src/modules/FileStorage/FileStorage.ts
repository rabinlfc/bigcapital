import { StorageEngine } from 'multer';

export interface StoredFile {
  body: Buffer;
  contentType?: string;
}

export interface SignedUrlOptions {
  // Name the browser saves the file under.
  filename?: string;
}

// How long a signed url stays valid, in seconds.
export const SIGNED_URL_EXPIRES_IN = 300;

/**
 * Stores the uploaded files. Implemented by `S3FileStorage` and
 * `LocalFileStorage`; `FileStorageModule` provides the configured one.
 */
export abstract class FileStorage {
  /**
   * Creates the multer engine that writes the uploads, and sets `file.key`.
   * @param {() => string} generateKey - Generates the key of the uploaded file.
   */
  abstract createUploadEngine(generateKey: () => string): StorageEngine;

  abstract get(key: string): Promise<StoredFile>;

  abstract delete(key: string): Promise<void>;

  /**
   * Retrieves a temporary url that opens the file without authentication.
   */
  abstract getSignedUrl(
    key: string,
    options?: SignedUrlOptions,
  ): Promise<string>;
}
