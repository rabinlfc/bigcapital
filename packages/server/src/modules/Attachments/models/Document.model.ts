import { Model } from 'objection';
import { TenantBaseModel } from '@/modules/System/models/TenantBaseModel';
import type { DocumentLinkModel } from './DocumentLink.model';

export class DocumentModel extends TenantBaseModel {
  originName!: string;
  size!: number;
  mimeType!: string;
  key!: string;
  createdAt!: Date;

  links?: DocumentLinkModel[];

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
   * Relationship mapping.
   */
  static get relationMappings() {
    const { DocumentLinkModel } = require('./DocumentLink.model');

    return {
      /**
       * Links of the document to the transactions it is attached to.
       */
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
