import { Inject, Injectable, Logger } from '@nestjs/common';
import { fromBuffer as fileTypeFromBuffer } from 'file-type';
import { TenantModelProxy } from '../../System/models/TenantBaseModel';
import type { AttachmentTotalDto } from '../dtos/Attachment.dto';
import { GetAttachment } from '../GetAttachment';
import { DocumentModel } from '../models/Document.model';
import { AttachmentTextReader } from './AttachmentTextReader';
import { findDocumentTotal } from './findDocumentTotal';

/** Raise when the reading changes, so that stored totals are read again. */
export const TOTAL_READING_VERSION = 1;

const MAX_FILE_SIZE = 25 * 1024 * 1024;
const PDF_TYPE = 'application/pdf';
const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const UNKNOWN_TOTAL: AttachmentTotalDto = { amount: null, label: null };

@Injectable()
export class GetAttachmentTotal {
  private readonly logger = new Logger(GetAttachmentTotal.name);

  constructor(
    private readonly getAttachment: GetAttachment,
    private readonly textReader: AttachmentTextReader,

    @Inject(DocumentModel.name)
    private readonly documentModel: TenantModelProxy<typeof DocumentModel>,
  ) {}

  /**
   * Retrieves the total printed on a document, reading the file only the first time.
   */
  async getTotal(key: string): Promise<AttachmentTotalDto> {
    const document = await this.documentModel()
      .query()
      .findOne({ key })
      .throwIfNotFound();

    const stored = document.totalReading;
    if (stored?.version === TOTAL_READING_VERSION) {
      return { amount: stored.amount, label: stored.label };
    }
    if (document.size > MAX_FILE_SIZE) return UNKNOWN_TOTAL;

    const { Body } = await this.getAttachment.getAttachment(key);
    const file = Buffer.from(await Body.transformToByteArray());

    let total: AttachmentTotalDto;
    try {
      total = await this.readTotal(file);
    } catch (error) {
      // Damaged and encrypted files end here. Not stored, in case the server was at fault.
      this.logger.warn(
        `Could not read the total of document ${document.id}: ${error}`,
      );
      return UNKNOWN_TOTAL;
    }
    await this.documentModel()
      .query()
      .findById(document.id)
      .patch({ totalReading: { version: TOTAL_READING_VERSION, ...total } });

    return total;
  }

  /**
   * Reads the total from the text of a file, and from a scan when it has none.
   */
  private async readTotal(file: Buffer): Promise<AttachmentTotalDto> {
    // The declared type comes from the uploader, so it isn't reliable.
    const type = await fileTypeFromBuffer(file);

    if (type?.mime === PDF_TYPE) {
      return (
        findDocumentTotal(await this.textReader.readPdf(file)) ??
        findDocumentTotal(await this.textReader.scanPdf(file)) ??
        UNKNOWN_TOTAL
      );
    }
    if (type && IMAGE_TYPES.includes(type.mime)) {
      return (
        findDocumentTotal(await this.textReader.scanImage(file)) ??
        UNKNOWN_TOTAL
      );
    }
    return UNKNOWN_TOTAL;
  }
}
