import {
  BadRequestException,
  Body,
  Controller,
  HttpCode,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import { ApiExcludeController } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { memoryStorage } from 'multer';
import { FileInterceptor } from '@/common/interceptors/file.interceptor';
import { AttachmentAction } from '@/modules/Attachments/Attachments.types';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import { ClassifyAttachmentDto } from '../dtos/classify-attachment.dto';
import { InvoiceClassificationService } from './InvoiceClassification.service';

const MAX_FILE_SIZE = 20 * 1024 ** 2;

@Controller('ai/invoice-classifications')
@ApiExcludeController()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class InvoiceClassificationController {
  constructor(
    private readonly invoiceClassification: InvoiceClassificationService,
  ) {}

  /**
   * Tells whether the file is an invoice. The file is kept in the memory for
   * the time of the request only.
   */
  @Post()
  @HttpCode(200)
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: MAX_FILE_SIZE, files: 1 },
    }),
  )
  @RequirePermission(AttachmentAction.Create, AbilitySubject.Attachment)
  // The files of a mailbox are sent one after another.
  @Throttle({ default: { limit: 120, ttl: 60000 } })
  public async classify(
    @UploadedFile() file: Express.Multer.File,
    @Body() dto: ClassifyAttachmentDto,
  ): Promise<{ isInvoice: boolean }> {
    if (!file) {
      throw new BadRequestException({
        errorType: 'FILE_UPLOAD_FAILED',
        message: 'No file uploaded.',
      });
    }
    return {
      isInvoice: await this.invoiceClassification.isInvoice({
        body: file.buffer,
        mimeType: file.mimetype,
        name: dto.name,
        subject: dto.subject,
      }),
    };
  }
}
