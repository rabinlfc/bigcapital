import { Body, Controller, HttpCode, Post, UseGuards } from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { AttachmentAction } from '@/modules/Attachments/Attachments.types';
import { BillAction } from '@/modules/Bills/Bills.types';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermissions } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import { SaleInvoiceAction } from '@/modules/SaleInvoices/SaleInvoice.types';
import { ExtractDocumentDto } from '../dtos/extract-document.dto';
import { DocumentExtractionService } from './DocumentExtraction.service';
import { DocumentPrefill } from './DocumentExtraction.types';

const VIEW_ATTACHMENT = {
  ability: AttachmentAction.View,
  subject: AbilitySubject.Attachment,
};

@Controller('ai/document-extractions')
@ApiExcludeController()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class DocumentExtractionController {
  constructor(private readonly documentExtraction: DocumentExtractionService) {}

  /**
   * Reads the values of a new bill from an uploaded document.
   */
  @Post('bill')
  @HttpCode(200)
  @RequirePermissions(VIEW_ATTACHMENT, {
    ability: BillAction.Create,
    subject: AbilitySubject.Bill,
  })
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  public extractBill(
    @Body() dto: ExtractDocumentDto,
  ): Promise<DocumentPrefill> {
    return this.documentExtraction.extract(dto.documentKey, 'Bill');
  }

  /**
   * Reads the values of a new invoice from an uploaded document.
   */
  @Post('invoice')
  @HttpCode(200)
  @RequirePermissions(VIEW_ATTACHMENT, {
    ability: SaleInvoiceAction.Create,
    subject: AbilitySubject.SaleInvoice,
  })
  @Throttle({ default: { limit: 20, ttl: 60000 } })
  public extractInvoice(
    @Body() dto: ExtractDocumentDto,
  ): Promise<DocumentPrefill> {
    return this.documentExtraction.extract(dto.documentKey, 'SaleInvoice');
  }
}
