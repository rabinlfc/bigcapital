import { Inject, Injectable } from '@nestjs/common';
import { PdfTemplateModel } from '../PdfTemplate/models/PdfTemplate';
import { TenantModelProxy } from '../System/models/TenantBaseModel';
import { TenancyContext } from '../Tenancy/TenancyContext.service';
import {
  DocumentsListResponseDto,
  GetDocumentsQueryDto,
} from './dtos/GetDocuments.dto';
import { DocumentModel } from './models/Document.model';

const DEFAULT_PAGE_SIZE = 20;

@Injectable()
export class GetDocuments {
  constructor(
    private readonly tenancyContext: TenancyContext,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,

    @Inject(PdfTemplateModel.name)
    private readonly pdfTemplateModel: TenantModelProxy<
      typeof PdfTemplateModel
    >,
  ) {}

  /**
   * Retrieves the paginated uploaded documents, the newest first.
   * @param {GetDocumentsQueryDto} query
   * @returns {Promise<DocumentsListResponseDto>}
   */
  async getDocuments(
    query: GetDocumentsQueryDto,
  ): Promise<DocumentsListResponseDto> {
    const page = query.page ?? 1;
    const pageSize = query.pageSize ?? DEFAULT_PAGE_SIZE;
    const logoKeys = await this.getLogoKeys();

    const { results, pagination } = await this.documentModel()
      .query()
      .whereNotIn('key', logoKeys)
      .onBuild((builder) => {
        if (query.archived !== undefined) {
          builder.modify('archived', query.archived);
        }
      })
      .withGraphFetched('links')
      .orderBy('id', 'desc')
      .pagination(page - 1, pageSize);

    const data = results.map((document) => ({
      id: document.id,
      key: document.key,
      originName: document.originName,
      mimeType: document.mimeType,
      size: document.size,
      createdAt: document.createdAt,
      links: (document.links ?? []).map((link) => ({
        modelRef: link.modelRef,
        // The model id is stored as a string.
        modelId: Number(link.modelId),
      })),
    }));
    return { data, pagination };
  }

  /**
   * Retrieves the storage keys of the branding logos. They are uploaded through
   * the attachments as well, but they aren't documents of the user.
   * @returns {Promise<string[]>}
   */
  private async getLogoKeys(): Promise<string[]> {
    const tenant = await this.tenancyContext.getTenant(true);
    const templates = await this.pdfTemplateModel()
      .query()
      .select('attributes');

    return [
      tenant.metadata?.logoKey,
      ...templates.map((template) => template.attributes?.companyLogoKey),
    ].filter((key): key is string => !!key);
  }
}
