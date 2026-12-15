import { Inject, Injectable } from '@nestjs/common';
import { Knex } from 'knex';
import { UnitOfWork } from '../Tenancy/TenancyDB/UnitOfWork.service';
import { FileStorage } from '../FileStorage/FileStorage';
import { DocumentModel } from './models/Document.model';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { DocumentLinkModel } from './models/DocumentLink.model';

@Injectable()
export class DeleteAttachment {
  constructor(
    private readonly uow: UnitOfWork,
    private readonly fileStorage: FileStorage,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,

    @Inject(DocumentLinkModel.name)
    private readonly documentLinkModel: TenantModelProxy<
      typeof DocumentLinkModel
    >,
  ) {}

  /**
   * Deletes the give file attachment file key.
   * @param {string} filekey
   */
  async delete(filekey: string): Promise<void> {
    const foundDocument = await this.documentModel()
      .query()
      .findOne('key', filekey)
      .throwIfNotFound();

    await this.fileStorage.delete(filekey);

    await this.uow.withTransaction(async (trx: Knex.Transaction) => {
      // Delete all document links
      await this.documentLinkModel()
        .query(trx)
        .where('documentId', foundDocument.id)
        .delete();

      // Delete thedocument.
      await this.documentModel().query(trx).findById(foundDocument.id).delete();
    });
  }
}
