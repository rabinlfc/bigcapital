import { ApiProperty } from '@nestjs/swagger';
import { IsDateString, Matches } from 'class-validator';

export class DashboardOverviewQueryDto {
  @ApiProperty({
    description: 'First day of the period the growth is measured over',
    format: 'date',
  })
  @IsDateString({ strict: true })
  @Matches(/^\d{4}-\d{2}-\d{2}$/)
  fromDate: string;
}
