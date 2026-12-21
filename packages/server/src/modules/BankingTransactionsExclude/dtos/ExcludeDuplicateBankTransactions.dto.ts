import { ApiProperty } from '@nestjs/swagger';
import { IsInt } from 'class-validator';
import { Type } from 'class-transformer';

export class ExcludeDuplicateBankTransactionsDto {
  @ApiProperty({
    description: 'Bank account whose duplicate transactions are excluded',
    example: 1,
  })
  @Type(() => Number)
  @IsInt()
  accountId: number;
}

export class ExcludeDuplicateBankTransactionsResponseDto {
  @ApiProperty({
    description: 'Number of transactions that were excluded',
    example: 12,
  })
  excludedCount: number;
}
