import { ApiProperty } from '@nestjs/swagger';

export class DashboardIncomeAndExpensesPointDto {
  @ApiProperty({ format: 'date', description: 'Ledger date' })
  date: string;

  @ApiProperty({
    description: 'Income of the day',
  })
  income: number;

  @ApiProperty({
    description: 'Expenses of the day',
  })
  expenses: number;
}

export class DashboardIncomeAndExpensesResponseDto {
  @ApiProperty({ description: 'Organization base currency code' })
  currencyCode: string;

  @ApiProperty({ description: 'Total income for the selected dates' })
  income: number;

  @ApiProperty({ description: 'Total expenses for the selected dates' })
  expenses: number;

  @ApiProperty({
    type: [DashboardIncomeAndExpensesPointDto],
    description: 'Days with ledger activity, in date order',
  })
  history: DashboardIncomeAndExpensesPointDto[];
}
