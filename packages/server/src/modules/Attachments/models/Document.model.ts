import { Model } from 'objection';
import { TenantBaseModel } from '@/modules/System/models/TenantBaseModel';
import { DocumentLinkModel } from './DocumentLink.model';

/** The total read from the file, with the version of the reader that found it. */
export interface DocumentTotalReading {
  version: number;
  amount: number | null;
  label: string | null;
}

export class DocumentModel extends TenantBaseModel {
  originName!: string;
  size!: number;
  mimeType!: string;
  key!: string;
  createdAt!: Date;
  totalReading?: DocumentTotalReading | null;
  links!: DocumentLinkModel[];

  /**
   * Table name
   */
  static get tableName() {
    return 'documents';
  }

  /**
   * Model timestamps.
   */
  get timestamps() {
    return ['createdAt', 'updatedAt'];
  }

  /**
   * Columns stored as JSON.
   */
  static get jsonAttributes() {
    return ['totalReading'];
  }

  /**
   * Model modifiers.
   */
  static get modifiers() {
    return {
      /**
       * Filters the archived documents, the ones attached to a transaction, or
       * the rest of them.
       */
      archived(query, archived = true) {
        const links = DocumentModel.relatedQuery('links');

        if (archived) {
          query.whereExists(links);
        } else {
          query.whereNotExists(links);
        }
      },
    };
  }

  /**
   * Connects a document to its linked accounting records.
   */
  static get relationMappings() {
    return {
      links: {
        relation: Model.HasManyRelation,
        modelClass: DocumentLinkModel,
        join: {
          from: 'documents.id',
          to: 'document_links.documentId',
        },
      },
    };
  }
}
