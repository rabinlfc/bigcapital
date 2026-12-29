import { Inject, Injectable } from '@nestjs/common';
import { FileStorage } from '../FileStorage/FileStorage';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { DocumentModel } from './models/Document.model';
import type {
  AttachmentsListDto,
  GetAttachmentsQueryDto,
} from './dtos/Attachment.dto';

@Injectable()
export class GetAttachment {
  constructor(
    private readonly fileStorage: FileStorage,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,
  ) {}

  /**
   * Pages documents before fetching their distinct categories so links never duplicate rows.
   */
  async getAttachments(
    query: GetAttachmentsQueryDto,
  ): Promise<AttachmentsListDto> {
    const { results, total } = await this.documentModel()
      .query()
      // Temporary HTML files for PDF generation share this table and have no upload metadata.
      .whereNotNull('originName')
      .whereNotNull('size')
      .orderBy('createdAt', 'desc')
      .orderBy('id', 'desc')
      .withGraphFetched('links')
      .modifyGraph(
        'links',
        /**
         * Retrieve only the record types needed to categorize each document.
         */
        (links) => links.distinct('documentId', 'modelRef').orderBy('modelRef'),
      )
      .page((query.page ?? 1) - 1, query.pageSize ?? 20);

    const documents = results.map(
      /**
       * Expose file metadata and record types without disclosing linked record IDs.
       */
      ({ id, key, originName, mimeType, size, createdAt, links }) => ({
        id,
        key,
        originName,
        mimeType,
        size,
        createdAt,
        modelRefs: links.map(
          /**
           * Extract the category for this link.
           */
          (link) => link.modelRef,
        ),
      }),
    );
    return { documents, total };
  }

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
