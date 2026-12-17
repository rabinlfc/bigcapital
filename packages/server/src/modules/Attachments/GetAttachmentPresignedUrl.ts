import { Inject, Injectable } from '@nestjs/common';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { DocumentModel } from './models/Document.model';
import { FileStorage, isInlineContentType } from '../FileStorage/FileStorage';

@Injectable()
export class GetAttachmentPresignedUrl {
  constructor(
    private readonly fileStorage: FileStorage,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,
  ) {}

  /**
   * Retrieves the presigned url of the given attachment key with the original filename.
   * @param {string} key -
   * @param {boolean} inline - Renders the file in the browser instead of
   *  downloading it, only for PDFs and images, the rest are still downloaded.
   * @returns {string}
   */
  async getPresignedUrl(key: string, inline = false) {
    const foundDocument = await this.documentModel()
      .query()
      .findOne({ key })
      .throwIfNotFound();

    return this.fileStorage.getSignedUrl(key, {
      // Falls back to the key, so the browser downloads the file either way.
      filename: foundDocument.originName || key.split('/').pop(),
      inline: inline && isInlineContentType(foundDocument.mimeType),
    });
  }
}
