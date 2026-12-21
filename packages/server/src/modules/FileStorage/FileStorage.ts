import { StorageEngine } from 'multer';

export interface StoredFile {
  body: Buffer;
  contentType?: string;
}

export interface SignedUrlOptions {
  // Name the browser saves the file under.
  filename?: string;
  // Asks the browser to render the file instead of downloading it. Honored only
  // for the types in `INLINE_CONTENT_TYPES`, the rest are still downloaded.
  inline?: boolean;
}

// Types that are safe to render inline: the browser shows them in its own
// viewer, none of them can run scripts in the origin they are served from.
export const INLINE_CONTENT_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
];

export const isInlineContentType = (contentType?: string | null): boolean =>
  !!contentType &&
  INLINE_CONTENT_TYPES.includes(contentType.split(';')[0].trim().toLowerCase());

/**
 * Builds the `Content-Disposition` header value of the given type and filename.
 */
export function contentDisposition(
  type: 'inline' | 'attachment',
  filename?: string,
): string {
  if (!filename) {
    return type;
  }
  // ASCII fallback for old clients, the UTF-8 name for the rest (RFC 6266).
  const fallback = filename
    .replace(/[^\x20-\x7e]/g, '_')
    .replace(/["\\]/g, '_');
  const encoded = encodeURIComponent(filename).replace(
    /['()*]/g,
    (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`,
  );
  return `${type}; filename="${fallback}"; filename*=UTF-8''${encoded}`;
}

// How long a signed url stays valid, in seconds.
export const SIGNED_URL_EXPIRES_IN = 300;

/**
 * Stores the uploaded files. Implemented by `S3FileStorage` and
 * `LocalFileStorage`; `FileStorageModule` provides the configured one.
 */
export abstract class FileStorage {
  /**
   * The largest file accepted, in bytes. Unlimited when it's not set.
   */
  readonly maxFileSize?: number;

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
