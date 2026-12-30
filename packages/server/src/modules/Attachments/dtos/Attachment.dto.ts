import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  Min,
} from 'class-validator';
import { ToNumber } from '@/common/decorators/Validators';
import { ATTACHMENT_TARGETS } from '../constants';

export class GetAttachmentsQueryDto {
  @ApiPropertyOptional({ minimum: 1, default: 1 })
  @IsOptional()
  @ToNumber()
  @IsInt()
  @Min(1)
  page?: number;

  @ApiPropertyOptional({ minimum: 1, maximum: 150, default: 20 })
  @IsOptional()
  @ToNumber()
  @IsInt()
  @Min(1)
  @Max(150)
  pageSize?: number;
}

export class AttachmentDocumentDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  key: string;

  @ApiProperty()
  originName: string;

  @ApiProperty()
  mimeType: string;

  @ApiProperty()
  size: number;

  @ApiProperty()
  createdAt: Date;

  @ApiProperty({
    type: [String],
    description: 'Distinct types of records linked to the document',
  })
  modelRefs: string[];
}

export class AttachmentsListDto {
  @ApiProperty({ type: [AttachmentDocumentDto] })
  documents: AttachmentDocumentDto[];

  @ApiProperty()
  total: number;
}

export class AttachmentTotalDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'Total printed on the document, or null when none was found',
    example: 525.38,
  })
  amount: number | null;

  @ApiProperty({
    type: String,
    nullable: true,
    description: 'Words printed next to the total',
    example: 'Invoice Total',
  })
  label: string | null;
}

export class AttachmentTransactionDto {
  @ApiProperty({
    enum: ATTACHMENT_TARGETS.map(
      /** Publish the supported model names for the transaction detail views. */
      ([modelRef]) => modelRef,
    ),
  })
  modelRef: (typeof ATTACHMENT_TARGETS)[number][0];

  @ApiProperty()
  modelId: number;

  @ApiProperty({
    description: 'Transaction number or record ID when unnumbered',
  })
  reference: string;
}

export class AttachmentUploadLimitsDto {
  @ApiProperty({
    type: Number,
    nullable: true,
    description: 'The largest file accepted in bytes, null when unlimited.',
    example: 15728640,
  })
  maxFileSize: number | null;
}

export class AttachmentLinkDto {
  @IsString()
  @IsNotEmpty()
  key: string;
}

export class UnlinkAttachmentDto {
  @IsNotEmpty()
  modelRef: string;

  @IsNotEmpty()
  modelId: number;
}

export class LinkAttachmentDto {
  @ApiProperty({
    description: 'Type of the transaction to attach the document to',
    enum: ATTACHMENT_TARGETS.map(([modelRef]) => modelRef),
    example: 'Bill',
  })
  @IsNotEmpty()
  modelRef: string;

  @ApiProperty({ description: 'Id of the transaction', example: 1 })
  @ToNumber()
  @IsInt()
  @IsNotEmpty()
  modelId: number;
}

export class UploadAttachmentDto {
  @ApiProperty({ type: 'string', format: 'binary' })
  file: any;
}
