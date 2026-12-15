import { IsOptional, IsString } from 'class-validator';
import { Type } from 'class-transformer';
import { ApiProperty } from '@nestjs/swagger';

export class GetUncategorizedTransactionsQueryDto {
  @IsOptional()
  @Type(() => Number)
  @ApiProperty({
    description: 'Page number for pagination',
    required: false,
    type: Number,
    example: 1,
  })
  page?: number;

  @IsOptional()
  @Type(() => Number)
  @ApiProperty({
    description: 'Number of items per page',
    required: false,
    type: Number,
    example: 10,
  })
  pageSize?: number;

  @IsOptional()
  @ApiProperty({
    description: 'Minimum date for filtering transactions',
    required: false,
    type: Date,
    example: '2023-01-01',
  })
  minDate?: Date;

  @IsOptional()
  @ApiProperty({
    description: 'Maximum date for filtering transactions',
    required: false,
    type: Date,
    example: '2023-12-31',
  })
  maxDate?: Date;

  @IsOptional()
  @Type(() => Number)
  @ApiProperty({
    description:
      'Minimum absolute amount for filtering transactions (deposits and withdrawals alike)',
    required: false,
    type: Number,
    example: 100,
  })
  minAmount?: number;

  @IsOptional()
  @Type(() => Number)
  @ApiProperty({
    description:
      'Maximum absolute amount for filtering transactions (deposits and withdrawals alike)',
    required: false,
    type: Number,
    example: 1000,
  })
  maxAmount?: number;

  @IsOptional()
  @IsString()
  @ApiProperty({
    description:
      'Filters transactions whose description contains this text (case-insensitive)',
    required: false,
    type: String,
    example: 'Amazon',
  })
  description?: string;
}
