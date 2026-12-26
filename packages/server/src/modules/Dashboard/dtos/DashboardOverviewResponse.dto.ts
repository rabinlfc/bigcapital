import { ApiProperty } from '@nestjs/swagger';

export const dashboardOverviewKeys = [
  'items',
  'vendors',
  'customers',
  'invoices',
  'estimates',
  'bills',
] as const;

export type DashboardOverviewKey = (typeof dashboardOverviewKeys)[number];

export class DashboardOverviewMetricDto {
  @ApiProperty({ enum: dashboardOverviewKeys, description: 'Counted resource' })
  key: DashboardOverviewKey;

  @ApiProperty({ description: 'Number of records' })
  total: number;

  @ApiProperty({
    description: 'Number of those records dated before the period started',
  })
  openingTotal: number;
}

export class DashboardOverviewResponseDto {
  @ApiProperty({
    type: [DashboardOverviewMetricDto],
    description: 'Record counts of the resources the user can view',
  })
  metrics: DashboardOverviewMetricDto[];
}
