import { join } from 'path';
import fileStorage from './file-storage';

describe('fileStorage config', () => {
  const env = process.env;

  const load = (values: Record<string, string>) => {
    process.env = { ...values };
    return fileStorage();
  };

  afterEach(() => {
    process.env = env;
  });

  it('stores files locally when the S3 access key is empty', () => {
    const rootPath = join(__dirname, '../../../../..');

    expect(load({ S3_ACCESS_KEY_ID: '' })).toEqual({
      driver: 'local',
      localPath: join(rootPath, 'local-files'),
    });
  });

  it('stores files in S3 when the access key is set', () => {
    expect(load({ S3_ACCESS_KEY_ID: 'key' }).driver).toBe('s3');
  });

  it('lets the driver be set explicitly', () => {
    expect(load({ FILE_STORAGE_DRIVER: 's3' }).driver).toBe('s3');
    expect(
      load({ FILE_STORAGE_DRIVER: 'local', S3_ACCESS_KEY_ID: 'key' }).driver,
    ).toBe('local');
    expect(() => load({ FILE_STORAGE_DRIVER: 'ftp' })).toThrow('ftp');
  });

  it('accepts an absolute path', () => {
    expect(load({ LOCAL_FILES_PATH: '/srv/files' }).localPath).toBe(
      '/srv/files',
    );
  });
});
