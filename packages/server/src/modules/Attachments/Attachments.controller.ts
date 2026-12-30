import type { Ability } from '@casl/ability';
import { extname } from 'node:path';
import * as mime from 'mime-types';
import { Response } from 'express';
import {
  ApiBody,
  ApiConsumes,
  ApiOperation,
  ApiParam,
  ApiQuery,
  ApiResponse,
  ApiTags,
} from '@nestjs/swagger';
import {
  BadRequestException,
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Post,
  Query,
  Req,
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  AttachmentsListDto,
  AttachmentTotalDto,
  AttachmentTransactionDto,
  AttachmentUploadLimitsDto,
  GetAttachmentsQueryDto,
  LinkAttachmentDto,
  UnlinkAttachmentDto,
  UploadAttachmentDto,
} from './dtos/Attachment.dto';
import {
  DocumentsListResponseDto,
  GetDocumentsQueryDto,
} from './dtos/GetDocuments.dto';
import { AttachmentsApplication } from './AttachmentsApplication';
import { FileInterceptor } from '@/common/interceptors/file.interceptor';
import { ApiCommonHeaders } from '@/common/decorators/ApiCommonHeaders';
import { RequirePermission } from '@/modules/Roles/RequirePermission.decorator';
import { PermissionGuard } from '@/modules/Roles/Permission.guard';
import { AuthorizationGuard } from '@/modules/Roles/Authorization.guard';
import { AbilitySubject } from '@/modules/Roles/Roles.types';
import { AttachmentAction, type UploadedAttachment } from './Attachments.types';

@ApiTags('Attachments')
@Controller('/attachments')
@ApiCommonHeaders()
@UseGuards(AuthorizationGuard, PermissionGuard)
export class AttachmentsController {
  /**
   * @param {AttachmentsApplication} attachmentsApplication - Attachments application.
   */
  constructor(
    private readonly attachmentsApplication: AttachmentsApplication,
  ) {}

  /**
   * Lists uploaded documents and their linked record types for the active tenant.
   */
  @Get()
  @RequirePermission(AttachmentAction.View, AbilitySubject.Attachment)
  @ApiOperation({ summary: 'List uploaded documents, newest first' })
  @ApiResponse({ status: 200, type: AttachmentsListDto })
  getAttachments(
    @Query() query: GetAttachmentsQueryDto,
  ): Promise<AttachmentsListDto> {
    return this.attachmentsApplication.list(query);
  }

  /**
   * List the transactions the caller may open from the document preview.
   */
  @Get('/:id/links')
  @RequirePermission(AttachmentAction.View, AbilitySubject.Attachment)
  @ApiOperation({
    summary: 'List visible transactions linked to an attachment',
  })
  @ApiParam({ name: 'id', description: 'Attachment storage key' })
  @ApiResponse({ status: 200, type: [AttachmentTransactionDto] })
  getAttachmentLinks(
    @Param('id') documentKey: string,
    @Req() { ability }: { ability: Ability },
  ): Promise<AttachmentTransactionDto[]> {
    return this.attachmentsApplication.links(documentKey, ability);
  }

  /**
   * Read the total printed on a document, to compare it with its transaction.
   */
  @Get('/:id/total')
  @RequirePermission(AttachmentAction.View, AbilitySubject.Attachment)
  @ApiOperation({ summary: 'Read the total printed on an attachment' })
  @ApiParam({ name: 'id', description: 'Attachment storage key' })
  @ApiResponse({ status: 200, type: AttachmentTotalDto })
  getAttachmentTotal(
    @Param('id') documentKey: string,
  ): Promise<AttachmentTotalDto> {
    return this.attachmentsApplication.total(documentKey);
  }

  /**
   * Uploads the attachment to the file storage and stores its metadata to DB.
   */
  @Post()
  @HttpCode(200)
  @UseInterceptors(FileInterceptor('file'))
  @ApiConsumes('multipart/form-data')
  @RequirePermission(AttachmentAction.Create, AbilitySubject.Attachment)
  @ApiOperation({ summary: 'Upload attachment' })
  @ApiBody({ description: 'Upload attachment', type: UploadAttachmentDto })
  @ApiResponse({
    status: 200,
    description: 'The document has been uploaded successfully',
  })
  @ApiResponse({
    status: 400,
    description: 'Bad request - no file was provided in the upload',
  })
  @ApiResponse({
    status: 413,
    description: 'The file is larger than the file storage accepts',
  })
  async uploadAttachment(@UploadedFile() file: UploadedAttachment) {
    if (!file) {
      throw new BadRequestException({
        errorType: 'FILE_UPLOAD_FAILED',
        message: 'No file uploaded.',
      });
    }
    const data = await this.attachmentsApplication.upload(file);

    return {
      status: 200,
      message: 'The document has uploaded successfully.',
      data,
    };
  }

  /**
   * Retrieves the uploaded documents with their links, optionally filtered by
   * whether they're archived. Declared before `/:id` to take precedence.
   */
  @Get('/documents')
  @ApiOperation({ summary: 'Get the uploaded documents' })
  @ApiResponse({
    status: 200,
    description: 'Returns the paginated uploaded documents, newest first',
    type: DocumentsListResponseDto,
  })
  @RequirePermission(AttachmentAction.View, AbilitySubject.Attachment)
  getDocuments(
    @Query() query: GetDocumentsQueryDto,
  ): Promise<DocumentsListResponseDto> {
    return this.attachmentsApplication.getDocuments(query);
  }

  /**
   * Retrieves the upload limits. Declared before `/:id` to take precedence.
   */
  @Get('/upload-limits')
  @ApiOperation({ summary: 'Get the attachments upload limits' })
  @ApiResponse({
    status: 200,
    description: 'Returns the upload limits of the file storage',
    type: AttachmentUploadLimitsDto,
  })
  getUploadLimits(): AttachmentUploadLimitsDto {
    return this.attachmentsApplication.getUploadLimits();
  }

  /**
   * Retrieves the given attachment key.
   */
  @Get('/:id')
  @ApiOperation({ summary: 'Get attachment by ID' })
  @ApiParam({ name: 'id', description: 'Attachment ID' })
  @ApiResponse({ status: 200, description: 'Returns the attachment file' })
  @RequirePermission(AttachmentAction.View, AbilitySubject.Attachment)
  async getAttachment(
    @Res() res: Response,
    @Param('id') documentId: string,
  ): Promise<Response | void> {
    const data = await this.attachmentsApplication.get(documentId);

    const contentType = data.contentType || 'application/octet-stream';
    const extension = mime.extension(contentType) || 'bin';

    // The keys of the locally stored files already have the extension.
    const filename = extname(documentId)
      ? documentId
      : `${documentId}.${extension}`;

    res.attachment(filename);
    res.set('X-Content-Type-Options', 'nosniff');
    res.set('Content-Type', contentType);
    res.send(data.body);
  }

  /**
   * Deletes the given document key.
   */
  @Delete('/:id')
  @ApiOperation({ summary: 'Delete attachment by ID' })
  @ApiParam({ name: 'id', description: 'Attachment ID' })
  @ApiResponse({
    status: 200,
    description: 'The document has been deleted successfully',
  })
  @RequirePermission(AttachmentAction.Delete, AbilitySubject.Attachment)
  async deleteAttachment(@Param('id') documentId: string) {
    await this.attachmentsApplication.delete(documentId);

    return {
      status: 200,
      message: 'The document has been delete successfully.',
    };
  }

  /**
   * Links the given document key.
   */
  @Post('/:id/link')
  @ApiOperation({ summary: 'Link attachment to a model' })
  @ApiParam({ name: 'id', description: 'Attachment ID' })
  @ApiBody({ type: LinkAttachmentDto })
  @RequirePermission(AttachmentAction.Create, AbilitySubject.Attachment)
  @ApiResponse({
    status: 200,
    description: 'The document has been linked successfully',
  })
  @ApiResponse({
    status: 403,
    description: 'The user is not allowed to edit the transaction',
  })
  async linkDocument(
    @Body() linkDocumentDto: LinkAttachmentDto,
    @Param('id') documentId: string,
    @Req() { ability }: { ability: Ability },
  ) {
    await this.attachmentsApplication.link(
      documentId,
      linkDocumentDto.modelRef,
      linkDocumentDto.modelId,
      ability,
    );

    return {
      status: 200,
      message: 'The document has been linked successfully.',
    };
  }

  /**
   * Unlinks the given document key.
   */
  @Post('/:id/unlink')
  @ApiOperation({ summary: 'Unlink attachment from a model' })
  @ApiParam({ name: 'id', description: 'Attachment ID' })
  @ApiBody({ type: UnlinkAttachmentDto })
  @RequirePermission(AttachmentAction.Delete, AbilitySubject.Attachment)
  @ApiResponse({
    status: 200,
    description: 'The document has been unlinked successfully',
  })
  async unlinkDocument(
    @Body() unlinkDto: UnlinkAttachmentDto,
    @Param('id') documentId: string,
  ) {
    await this.attachmentsApplication.unlink(
      documentId,
      unlinkDto.modelRef,
      unlinkDto.modelId,
    );

    return {
      status: 200,
      message: 'The document has been unlinked successfully.',
    };
  }

  /**
   * Retreives the presigned url of the given attachment key.
   */
  @Get('/:id/presigned-url')
  @ApiOperation({ summary: 'Get presigned URL for attachment' })
  @ApiParam({ name: 'id', description: 'Attachment ID' })
  @ApiQuery({
    name: 'inline',
    required: false,
    type: Boolean,
    description:
      'Renders PDFs and images in the browser instead of downloading them.',
  })
  @ApiResponse({
    status: 200,
    description: 'Returns the presigned URL for the attachment',
  })
  @RequirePermission(AttachmentAction.View, AbilitySubject.Attachment)
  async getAttachmentPresignedUrl(
    @Param('id') documentKey: string,
    @Query('inline') inline?: string,
  ) {
    const presignedUrl = await this.attachmentsApplication.getPresignedUrl(
      documentKey,
      inline === 'true' || inline === '1',
    );

    return { presignedUrl };
  }
}
