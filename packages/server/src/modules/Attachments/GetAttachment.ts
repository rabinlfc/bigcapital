import { Inject, Injectable } from '@nestjs/common';
import { FileStorage } from '../FileStorage/FileStorage';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { DocumentModel } from './models/Document.model';

@Injectable()
export class GetAttachment {
  constructor(
    private readonly fileStorage: FileStorage,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,
  ) {}

  /**
   * Retrieves data of the given document key.
   * @param {string} filekey
   */
  async getAttachment(filekey: string) {
    await this.documentModel()
      .query()
      .findOne('key', filekey)
      .throwIfNotFound();

    return this.fileStorage.get(filekey);
  }
}
