import {
  DeleteObjectCommand,
  GetObjectCommand,
  S3Client,
} from '@aws-sdk/client-s3';
import { getSignedUrl } from '@aws-sdk/s3-request-presigner';
import { StorageEngine } from 'multer';
import * as multerS3 from 'multer-s3';
import {
  contentDisposition,
  FileStorage,
  SIGNED_URL_EXPIRES_IN,
  SignedUrlOptions,
  StoredFile,
} from './FileStorage';

export class S3FileStorage extends FileStorage {
  constructor(
    private readonly s3Client: S3Client,
    private readonly bucket: string,
  ) {
    super();
  }

  createUploadEngine(generateKey: () => string): StorageEngine {
    return multerS3({
      s3: this.s3Client,
      bucket: this.bucket,
      contentType: multerS3.AUTO_CONTENT_TYPE,
      // Omits multer-s3's default "private" ACL so ACL-disabled buckets accept uploads.
      acl: (_req, _file, cb) => cb(null, undefined),
      metadata: (req, file, cb) => cb(null, { fieldName: file.fieldname }),
      key: (req, file, cb) => {
        try {
          cb(null, generateKey());
        } catch (error) {
          cb(error);
        }
      },
    });
  }

  async get(key: string): Promise<StoredFile> {
    const data = await this.s3Client.send(
      new GetObjectCommand({ Bucket: this.bucket, Key: key }),
    );
    return {
      body: Buffer.from(await data.Body.transformToByteArray()),
      contentType: data.ContentType,
    };
  }

  async delete(key: string): Promise<void> {
    await this.s3Client.send(
      new DeleteObjectCommand({ Bucket: this.bucket, Key: key }),
    );
  }

  getSignedUrl(key: string, options: SignedUrlOptions = {}): Promise<string> {
    // The object type was detected on upload, so `inline` is only asked for
    // the types that are safe to render, see `GetAttachmentPresignedUrl`.
    const type = options.inline ? 'inline' : 'attachment';
    const command = new GetObjectCommand({
      Bucket: this.bucket,
      Key: key,
      ...((options.filename || options.inline) && {
        ResponseContentDisposition: contentDisposition(type, options.filename),
      }),
    });
    return getSignedUrl(this.s3Client, command, {
      expiresIn: SIGNED_URL_EXPIRES_IN,
    });
  }
}
