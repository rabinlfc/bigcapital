import { Module } from '@nestjs/common';
import { randomUUID } from 'node:crypto';
import { ClsService } from 'nestjs-cls';
import { FileStorage } from '../FileStorage/FileStorage';
import { FileStorageModule } from '../FileStorage/FileStorage.module';
import { DeleteAttachment } from './DeleteAttachment';
import { GetAttachment } from './GetAttachment';
import { GetAttachmentLinks } from './GetAttachmentLinks';
import { GetAttachmentPresignedUrl } from './GetAttachmentPresignedUrl';
import { GetDocuments } from './GetDocuments';
import { AttachmentTextReader } from './totals/AttachmentTextReader';
import { GetAttachmentTotal } from './totals/GetAttachmentTotal';
import { LinkAttachment } from './LinkAttachment';
import { UnlinkAttachment } from './UnlinkAttachment';
import { ValidateAttachments } from './ValidateAttachments';
import { AttachmentsOnBillPayments } from './events/AttachmentsOnPaymentsMade';
import { AttachmentsOnBills } from './events/AttachmentsOnBills';
import { AttachmentsOnCreditNote } from './events/AttachmentsOnCreditNote';
import { AttachmentsOnExpenses } from './events/AttachmentsOnExpenses';
import { AttachmentsOnPaymentsReceived } from './events/AttachmentsOnPaymentsReceived';
import { AttachmentsOnManualJournals } from './events/AttachmentsOnManualJournals';
import { AttachmentsOnVendorCredits } from './events/AttachmentsOnVendorCredits';
import { AttachmentsOnSaleInvoiceCreated } from './events/AttachmentsOnSaleInvoice';
import { AttachmentsOnSaleReceipt } from './events/AttachmentsOnSaleReceipts';
import { AttachmentsOnSaleEstimates } from './events/AttachmentsOnSaleEstimates';
import { AttachmentsController } from './Attachments.controller';
import { TenancyModule } from '../Tenancy/Tenancy.module';
import { RegisterTenancyModel } from '../Tenancy/TenancyModels/Tenancy.module';
import { DocumentModel } from './models/Document.model';
import { DocumentLinkModel } from './models/DocumentLink.model';
import { AttachmentsApplication } from './AttachmentsApplication';
import { UploadDocument } from './UploadDocument';
import { MULTER_MODULE_OPTIONS } from '@/common/constants/files.constants';

const models = [
  RegisterTenancyModel(DocumentModel),
  RegisterTenancyModel(DocumentLinkModel),
];

@Module({
  imports: [TenancyModule, FileStorageModule, ...models],
  exports: [...models, GetAttachment, GetAttachmentPresignedUrl],
  controllers: [AttachmentsController],
  providers: [
    DeleteAttachment,
    GetAttachment,
    GetAttachmentLinks,
    AttachmentTextReader,
    GetAttachmentTotal,
    GetAttachmentPresignedUrl,
    GetDocuments,
    LinkAttachment,
    UnlinkAttachment,
    ValidateAttachments,
    AttachmentsOnBillPayments,
    AttachmentsOnBills,
    AttachmentsOnCreditNote,
    AttachmentsOnExpenses,
    AttachmentsOnPaymentsReceived,
    AttachmentsOnManualJournals,
    AttachmentsOnVendorCredits,
    AttachmentsOnSaleInvoiceCreated,
    AttachmentsOnSaleReceipt,
    AttachmentsOnSaleEstimates,
    AttachmentsApplication,
    UploadDocument,
    {
      provide: MULTER_MODULE_OPTIONS,
      inject: [FileStorage, ClsService],
      useFactory: (fileStorage: FileStorage, cls: ClsService) => ({
        storage: fileStorage.createUploadEngine(() => {
          const organizationId = cls.get<string>('organizationId');
          if (!organizationId) {
            throw new Error('Tenant context required for upload.');
          }
          return `${organizationId}/${randomUUID()}`;
        }),
        // Multer also rejects the files that are exactly at the limit.
        limits: fileStorage.maxFileSize
          ? { fileSize: fileStorage.maxFileSize + 1 }
          : undefined,
      }),
    },
  ],
})
export class AttachmentsModule {}
