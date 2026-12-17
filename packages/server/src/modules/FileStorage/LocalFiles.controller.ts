import { Controller, Get, NotFoundException, Query, Res } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Response } from 'express';
import { PublicRoute } from '@/modules/Auth/guards/jwt.guard';
import {
  contentDisposition,
  FileStorage,
  isInlineContentType,
} from './FileStorage';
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
    // Only PDFs and raster images, detected from the content, may render inline:
    // the browser shows them in its own viewer, where no script of ours runs.
    const inline =
      params.disposition === 'inline' && isInlineContentType(file.contentType);

    res.set(
      'Content-Disposition',
      contentDisposition(
        inline ? 'inline' : 'attachment',
        params.filename || undefined,
      ),
    );
    res.set('Content-Type', file.contentType || 'application/octet-stream');
    res.set('X-Content-Type-Options', 'nosniff');
    // Browsers don't load their PDF viewer in a document whose policy blocks
    // plugins or sandboxes it, so an inline PDF goes without the policy; the
    // viewer runs apart from the page and no script runs in our origin.
    if (!(inline && file.contentType === 'application/pdf')) {
      res.set('Content-Security-Policy', "default-src 'none'; sandbox");
    }
    res.set('Cross-Origin-Resource-Policy', 'cross-origin');
    res.set('Cache-Control', 'private, max-age=300');
    res.send(file.body);
  }
}
