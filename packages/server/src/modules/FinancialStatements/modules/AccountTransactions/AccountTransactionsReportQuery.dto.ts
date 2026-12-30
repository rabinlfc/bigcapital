import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import {
  IsArray,
  IsDateString,
  IsEnum,
  IsInt,
  IsOptional,
  Matches,
} from 'class-validator';
import { ToNumber } from '@/common/decorators/Validators';
import { AccountingBasis } from '@/common/types/AccountingBasis';

export class AccountTransactionsReportQueryDto {
  @ApiProperty({
    description: 'Id of the account, its sub-accounts are included',
    type: Number,
    example: 1,
  })
  @ToNumber()
  @IsInt()
  accountId: number;

  @ApiPropertyOptional({
    description: 'First transaction date, inclusive',
    format: 'date',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fromDate?: string;

  @ApiPropertyOptional({
    description: 'Last transaction date, inclusive',
    format: 'date',
  })
  @IsOptional()
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  toDate?: string;

  @ApiPropertyOptional({
    description: 'Accounting basis, the one of the organization by default',
    enum: AccountingBasis,
  })
  @IsOptional()
  @IsEnum(AccountingBasis)
  basis?: AccountingBasis;

  @ApiPropertyOptional({
    description: 'Ids of the branches, all of them by default',
    type: [Number],
  })
  @IsOptional()
  @IsArray()
  branchesIds?: number[];
}
