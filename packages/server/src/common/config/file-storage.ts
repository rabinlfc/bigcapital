import { isAbsolute, join, resolve } from 'path';
import { registerAs } from '@nestjs/config';

export type FileStorageDriver = 's3' | 'local';

// The repository root, seen from both `src/common/config` and `dist/common/config`.
const ROOT_PATH = join(__dirname, '../../../../..');

/**
 * Picks where uploaded files are stored. Without an explicit driver, files go to
 * S3 when an access key is set and to a local folder when it is empty.
 */
const resolveDriver = (): FileStorageDriver => {
  const driver = process.env.FILE_STORAGE_DRIVER?.trim().toLowerCase();

  if (driver === 's3' || driver === 'local') {
    return driver;
  }
  if (driver) {
    throw new Error(
      `FILE_STORAGE_DRIVER must be "s3", "local" or empty, got "${driver}".`,
    );
  }
  return process.env.S3_ACCESS_KEY_ID?.trim() ? 's3' : 'local';
};

const resolveLocalPath = (): string => {
  const path = process.env.LOCAL_FILES_PATH?.trim() || 'local-files';

  return isAbsolute(path) ? path : resolve(ROOT_PATH, path);
};

export default registerAs('fileStorage', () => ({
  driver: resolveDriver(),
  localPath: resolveLocalPath(),
}));
