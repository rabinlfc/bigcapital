import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { ToBoolean } from '@/common/decorators/Validators';
import { DynamicFilterQueryDto } from '@/modules/DynamicListing/dtos/DynamicFilterQuery.dto';

export class GetSaleInvoicesQueryDto extends DynamicFilterQueryDto {
  @ApiPropertyOptional({
    description:
      'Lists the overdue invoices first, then the due and the paid ones',
    type: Boolean,
  })
  @IsOptional()
  @IsBoolean()
  @ToBoolean()
  groupByStatus?: boolean;
}
