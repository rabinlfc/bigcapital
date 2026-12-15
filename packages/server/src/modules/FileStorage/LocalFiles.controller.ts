import { Controller, Get, NotFoundException, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Response } from 'express';
import { PublicRoute } from '@/modules/Auth/guards/jwt.guard';
import { FileStorage } from './FileStorage';
import { LocalFileStorage, SignedFileParams } from './LocalFileStorage';

/**
 * Serves the signed urls of the files stored in the local folder, the way S3
 * serves its presigned urls.
 */
@ApiExcludeController()
@Controller('/local-files')
@PublicRoute()
export class LocalFilesController {
  constructor(private readonly fileStorage: FileStorage) {}

  @Get()
  async getFile(
    @Query() params: SignedFileParams,
    @Res() res: Response,
  ): Promise<void> {
    if (
      !(this.fileStorage instanceof LocalFileStorage) ||
      !this.fileStorage.verifySignedParams(params)
    ) {
      throw new NotFoundException('The file is not found or the url expired.');
    }
    const file = await this.fileStorage.get(params.key);

    // The files are uploaded by users and share the origin of the application, so
    // they are downloaded and never run as a page. Images still load in `<img>`.
    res.attachment(params.filename || undefined);
    res.set('Content-Type', file.contentType || 'application/octet-stream');
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Security-Policy', "default-src 'none'; sandbox");
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    res.set('Cache-Control', 'private, max-age=300');
    res.send(file.body);
  }
}
