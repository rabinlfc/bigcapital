import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsInt, IsOptional, Max, Min } from 'class-validator';
import { ToBoolean, ToNumber } from '@/common/decorators/Validators';
import { PaginatedResponseDto } from '@/common/dtos/PaginatedResults.dto';

export class GetDocumentsQueryDto {
  @ApiPropertyOptional({ type: Number, minimum: 1, example: 1 })
  @IsInt()
  @Min(1)
  @ToNumber()
  @IsOptional()
  page?: number;

  @ApiPropertyOptional({ type: Number, minimum: 1, maximum: 200, example: 20 })
  @IsInt()
  @Min(1)
  @Max(200)
  @ToNumber()
  @IsOptional()
  pageSize?: number;

  @ApiPropertyOptional({
    description:
      'A document is archived once it is attached to a transaction. Lists both when omitted.',
    type: Boolean,
  })
  @IsOptional()
  @IsBoolean()
  @ToBoolean()
  archived?: boolean;
}

export class DocumentLinkResponseDto {
  @ApiProperty({
    description: 'The type of the transaction the document is attached to.',
    example: 'Bill',
  })
  modelRef: string;

  @ApiProperty({ example: 1 })
  modelId: number;
}

export class DocumentResponseDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ description: 'The file storage key of the document.' })
  key: string;

  @ApiProperty({ example: 'receipt.pdf' })
  originName: string;

  @ApiProperty({ example: 'application/pdf' })
  mimeType: string;

  @ApiProperty({ description: 'The file size in bytes.', example: 52431 })
  size: number;

  @ApiProperty({ type: String, format: 'date-time' })
  createdAt: Date;

  @ApiProperty({ type: [DocumentLinkResponseDto] })
  links: DocumentLinkResponseDto[];
}

export class DocumentsListResponseDto extends PaginatedResponseDto<DocumentResponseDto> {
  @ApiProperty({ type: [DocumentResponseDto] })
  data: DocumentResponseDto[];
}
