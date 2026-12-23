import {
  BadGatewayException,
  Inject,
  Injectable,
  Logger,
  ServiceUnavailableException,
  UnprocessableEntityException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { generateText, Output } from 'ai';
import { ACCOUNT_TYPE } from '@/constants/accounts';
import { Account } from '@/modules/Accounts/models/Account.model';
import { GetAttachment } from '@/modules/Attachments/GetAttachment';
import { DocumentModel } from '@/modules/Attachments/models/Document.model';
import { Customer } from '@/modules/Customers/models/Customer';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TenancyContext } from '@/modules/Tenancy/TenancyContext.service';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';
import { Vendor } from '@/modules/Vendors/models/Vendor';
import { AI_MODEL, AiLanguageModel } from '../providers/ai-model.provider';
import {
  AccountHistoryEntry,
  ContactCandidate,
  DocumentPrefill,
  DocumentTransactionType,
  ExtractedDocument,
  extractedDocumentSchema,
} from './DocumentExtraction.types';
import { buildExtractionPrompt, ExtractionAccount } from './prompt';
import {
  matchContact,
  normalizeDates,
  normalizeLines,
  normalizeNumber,
  predictAccountId,
} from './utils';

/** The file types the model reads. */
const READABLE_MIME_TYPES = [
  'application/pdf',
  'image/png',
  'image/jpeg',
  'image/webp',
];
const MAX_DOCUMENT_SIZE = 20 * 1024 ** 2;

// A long bill has many lines, the limit of the chat answers would cut them.
const MAX_OUTPUT_TOKENS = 8000;

// The past entries of the contact the accounts are predicted from.
const HISTORY_LIMIT = 200;

/** The accounts the entries of each transaction type can be posted to. */
const ACCOUNT_TYPES: Record<DocumentTransactionType, string[]> = {
  Bill: [
    ACCOUNT_TYPE.EXPENSE,
    ACCOUNT_TYPE.OTHER_EXPENSE,
    ACCOUNT_TYPE.COST_OF_GOODS_SOLD,
  ],
  SaleInvoice: [ACCOUNT_TYPE.INCOME, ACCOUNT_TYPE.OTHER_INCOME],
};

@Injectable()
export class DocumentExtractionService {
  private readonly logger = new Logger(DocumentExtractionService.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly tenancyContext: TenancyContext,
    private readonly getAttachment: GetAttachment,

    @Inject(AI_MODEL)
    private readonly model: AiLanguageModel | null,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,

    @Inject(Account.name)
    private readonly accountModel: TenantModelProxy<typeof Account>,

    @Inject(Vendor.name)
    private readonly vendorModel: TenantModelProxy<typeof Vendor>,

    @Inject(Customer.name)
    private readonly customerModel: TenantModelProxy<typeof Customer>,

    @Inject(ItemEntry.name)
    private readonly itemEntryModel: TenantModelProxy<typeof ItemEntry>,
  ) {}

  /**
   * Whether the documents can be read by the AI model.
   */
  public isEnabled(): boolean {
    return (
      this.model !== null &&
      this.configService.get<boolean>('ai.enabled') === true &&
      this.configService.get<boolean>('ai.documentExtractionEnabled') === true
    );
  }

  /**
   * Reads the uploaded document and retrieves the values to fill the form of a
   * new bill or invoice with. Nothing is saved.
   * @param {string} documentKey - The file storage key of the document.
   * @param {DocumentTransactionType} type - The transaction to create.
   * @returns {Promise<DocumentPrefill>}
   */
  public async extract(
    documentKey: string,
    type: DocumentTransactionType,
  ): Promise<DocumentPrefill> {
    if (!this.isEnabled()) {
      throw new ServiceUnavailableException(
        'Reading the documents is not configured.',
      );
    }
    const accounts = await this.getAccounts(type);
    const extracted = await this.readDocument(documentKey, type, accounts);

    const contact = matchContact(extracted, await this.getContacts(type));
    const history = contact ? await this.getHistory(type, contact.id) : [];
    const allowedIds = new Set(accounts.map(({ id }) => id));

    const documentNumber = normalizeNumber(extracted.documentNumber);
    const referenceNumber = normalizeNumber(extracted.referenceNumber);

    return {
      contactId: contact?.id ?? null,
      contactName: normalizeNumber(extracted.contactName),
      documentNumber,
      referenceNumber:
        referenceNumber === documentNumber ? null : referenceNumber,
      ...normalizeDates(extracted),
      currencyCode: extracted.currencyCode?.trim().toUpperCase() || null,
      total: extracted.total,
      lines: normalizeLines(extracted, (description, suggestedId) =>
        predictAccountId(description, suggestedId, history, allowedIds),
      ),
    };
  }

  /**
   * Reads the document data by the AI model.
   */
  private async readDocument(
    documentKey: string,
    type: DocumentTransactionType,
    accounts: ExtractionAccount[],
  ): Promise<ExtractedDocument> {
    const document = await this.documentModel()
      .query()
      .findOne('key', documentKey)
      .throwIfNotFound();

    if (
      !READABLE_MIME_TYPES.includes(document.mimeType) ||
      document.size > MAX_DOCUMENT_SIZE
    ) {
      throw new UnprocessableEntityException({
        errorType: 'DOCUMENT_NOT_READABLE',
        message: 'Only PDFs and images up to 20 MB can be read.',
      });
    }
    const { body } = await this.getAttachment.getAttachment(documentKey);
    const metadata = await this.tenancyContext.getTenantMetadata();

    try {
      const { output } = await generateText({
        model: this.model!,
        output: Output.object({ schema: extractedDocumentSchema }),
        system: buildExtractionPrompt({
          type,
          organizationName: metadata?.name ?? '',
          baseCurrency: metadata?.baseCurrency ?? 'USD',
          accounts,
        }),
        messages: [
          {
            role: 'user',
            content: [
              { type: 'text', text: 'Read this document.' },
              { type: 'file', data: body, mediaType: document.mimeType },
            ],
          },
        ],
        maxOutputTokens: MAX_OUTPUT_TOKENS,
        maxRetries: 1,
        timeout: this.configService.get<number>('ai.requestTimeoutMs'),
        providerOptions: {
          openai: {
            store: false,
            reasoningEffort:
              this.configService.get<string>('ai.reasoningEffort'),
          },
        },
      });
      return output;
    } catch (error) {
      // The error may hold the content of the document, logs its message only.
      this.logger.error(
        `Failed to read the document: ${(error as Error)?.message ?? error}`,
      );
      throw new BadGatewayException({
        errorType: 'DOCUMENT_READ_FAILED',
        message: 'The document could not be read.',
      });
    }
  }

  /**
   * Retrieves the active accounts the entries can be posted to.
   */
  private async getAccounts(
    type: DocumentTransactionType,
  ): Promise<ExtractionAccount[]> {
    const accounts = await this.accountModel()
      .query()
      .whereIn('accountType', ACCOUNT_TYPES[type])
      .where('active', true)
      .orderBy('code');

    return accounts.map(({ id, code, name }) => ({
      id: id as number,
      code,
      name,
    }));
  }

  /**
   * Retrieves the contacts to look for the other party in.
   */
  private async getContacts(
    type: DocumentTransactionType,
  ): Promise<ContactCandidate[]> {
    const columns = ['id', 'displayName', 'companyName', 'email'];
    const contacts =
      type === 'Bill'
        ? await this.vendorModel().query().select(columns)
        : await this.customerModel().query().select(columns);

    return contacts as ContactCandidate[];
  }

  /**
   * Retrieves the accounts of the last entries of the contact.
   */
  private async getHistory(
    type: DocumentTransactionType,
    contactId: number,
  ): Promise<AccountHistoryEntry[]> {
    const { relation, contactColumn, accountColumn } =
      type === 'Bill'
        ? ({
            relation: 'bill',
            contactColumn: 'bill.vendorId',
            accountColumn: 'costAccountId',
          } as const)
        : ({
            relation: 'invoice',
            contactColumn: 'invoice.customerId',
            accountColumn: 'sellAccountId',
          } as const);

    const entries = await this.itemEntryModel()
      .query()
      .joinRelated(relation)
      .where('items_entries.referenceType', type)
      .where(contactColumn, contactId)
      .whereNotNull(`items_entries.${accountColumn}`)
      .orderBy('items_entries.id', 'desc')
      .limit(HISTORY_LIMIT)
      .select('items_entries.description', `items_entries.${accountColumn}`);

    return entries.map((entry) => ({
      description: entry.description,
      accountId: entry[accountColumn],
    }));
  }
}
