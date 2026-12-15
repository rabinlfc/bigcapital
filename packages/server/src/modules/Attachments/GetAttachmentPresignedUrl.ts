import { Inject, Injectable } from '@nestjs/common';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { DocumentModel } from './models/Document.model';
import { FileStorage } from '../FileStorage/FileStorage';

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
   * @returns {string}
   */
  async getPresignedUrl(key: string) {
    const foundDocument = await this.documentModel()
      .query()
      .findOne({ key })
      .throwIfNotFound();

    return this.fileStorage.getSignedUrl(key, {
      // Falls back to the key, so the browser downloads the file either way.
      filename: foundDocument.originName || key.split('/').pop(),
    });
  }
}
