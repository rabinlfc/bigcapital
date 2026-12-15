import { Logger, Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { S3Client } from '@aws-sdk/client-s3';
import { S3_CLIENT, S3Module } from '../S3/S3.module';
import { FileStorage } from './FileStorage';
import { LocalFilesController } from './LocalFiles.controller';
import { LocalFileStorage } from './LocalFileStorage';
import { S3FileStorage } from './S3FileStorage';

@Module({
  imports: [S3Module],
  controllers: [LocalFilesController],
  providers: [
    {
      provide: FileStorage,
      inject: [ConfigService, S3_CLIENT],
      useFactory: (
        configService: ConfigService,
        s3Client: S3Client,
      ): FileStorage => {
        const { driver, localPath } = configService.get('fileStorage');

        if (driver === 's3') {
          return new S3FileStorage(s3Client, configService.get('s3.bucket'));
        }
        new Logger('FileStorage').log(`Storing files in ${localPath}`);

        return new LocalFileStorage({
          rootPath: localPath,
          baseUrl: configService.get('app.baseUrl'),
          secret: configService.getOrThrow('jwt.secret'),
        });
      },
    },
  ],
  exports: [FileStorage],
})
export class FileStorageModule {}
