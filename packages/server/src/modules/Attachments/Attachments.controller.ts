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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from '@nestjs/common';
import {
  AttachmentUploadLimitsDto,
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
import { AttachmentAction } from './Attachments.types';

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
  async uploadAttachment(@UploadedFile() file: Express.Multer.File) {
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
   * Retrieves the uploaded documents.
   */
  @Get()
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

    res.set('Content-Disposition', `filename="${filename}"`);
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
  async linkDocument(
    @Body() linkDocumentDto: LinkAttachmentDto,
    @Param('id') documentId: string,
  ) {
    await this.attachmentsApplication.link(
      documentId,
      linkDocumentDto.modelRef,
      linkDocumentDto.modelId,
    );

    return {
      status: 200,
      message: 'The document has been linked successfully.',
    };
  }

  /**
   * Links the given document key.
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
    await this.attachmentsApplication.link(
      documentId,
      unlinkDto.modelRef,
      unlinkDto.modelId,
    );

    return {
      status: 200,
      message: 'The document has been linked successfully.',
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
