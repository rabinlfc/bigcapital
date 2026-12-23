import { ApiProperty } from '@nestjs/swagger';

export class DashboardNetProfitPointDto {
  @ApiProperty({ format: 'date', description: 'Ledger date' })
  date: string;

  @ApiProperty({
    description: 'Net profit or loss of the day',
  })
  amount: number;
}

export class DashboardNetProfitResponseDto {
  @ApiProperty({ description: 'Net profit or loss for the selected dates' })
  current: number;

  @ApiProperty({ description: 'Net profit or loss for the comparison dates' })
  previous: number;

  @ApiProperty({ description: 'Organization base currency code' })
  currencyCode: string;

  @ApiProperty({ format: 'date' })
  comparisonFromDate: string;

  @ApiProperty({ format: 'date' })
  comparisonToDate: string;

  @ApiProperty({
    type: [DashboardNetProfitPointDto],
    description: 'Days with ledger activity, in date order',
  })
  history: DashboardNetProfitPointDto[];
}
