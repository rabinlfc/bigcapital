import { ApiProperty } from '@nestjs/swagger';
import { FinancialReportMetaDto } from '../../dtos/FinancialReportResponse.dto';
import { AccountingBasis } from '@/common/types/AccountingBasis';

export class AccountTransactionsReportAccountDto {
  @ApiProperty()
  id: number;

  @ApiProperty()
  name: string;

  @ApiProperty({ type: String, nullable: true })
  code: string | null;
}

export class AccountTransactionsReportEntryDto {
  @ApiProperty({ description: 'Ledger entry ID' })
  id: number;

  @ApiProperty({ format: 'date' })
  date: string;

  @ApiProperty()
  formattedDate: string;

  @ApiProperty({ example: 'Bill' })
  referenceType: string;

  @ApiProperty({ description: 'Id of the bill, invoice or other transaction' })
  referenceId: number;

  @ApiProperty({ description: 'Translated type of the transaction' })
  transactionType: string;

  @ApiProperty({ type: String, nullable: true })
  transactionNumber: string | null;

  @ApiProperty({ type: String, nullable: true })
  referenceNumber: string | null;

  @ApiProperty({
    description: 'Customer or vendor of the transaction',
    type: String,
    nullable: true,
  })
  contactName: string | null;

  @ApiProperty({ description: 'The account, or its sub-account' })
  accountName: string;

  @ApiProperty({ type: String, nullable: true })
  description: string | null;

  @ApiProperty({
    description:
      'Amount in the base currency, negative when it reduces the account',
  })
  amount: number;

  @ApiProperty()
  formattedAmount: string;
}

export class AccountTransactionsReportMetaDto extends FinancialReportMetaDto {
  @ApiProperty({ type: String, nullable: true })
  formattedFromDate: string | null;

  @ApiProperty({ type: String, nullable: true })
  formattedToDate: string | null;

  @ApiProperty({ enum: AccountingBasis })
  basis: AccountingBasis;
}

export class AccountTransactionsReportResponseDto {
  @ApiProperty({ type: AccountTransactionsReportAccountDto })
  account: AccountTransactionsReportAccountDto;

  @ApiProperty({ type: [AccountTransactionsReportEntryDto] })
  transactions: AccountTransactionsReportEntryDto[];

  @ApiProperty({ description: 'Sum of the transactions amounts' })
  total: number;

  @ApiProperty()
  formattedTotal: string;

  @ApiProperty({ type: AccountTransactionsReportMetaDto })
  meta: AccountTransactionsReportMetaDto;
}
