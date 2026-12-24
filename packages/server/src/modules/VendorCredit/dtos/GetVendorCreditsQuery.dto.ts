import { ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsOptional } from 'class-validator';
import { ToBoolean } from '@/common/decorators/Validators';
import { DynamicFilterQueryDto } from '@/modules/DynamicListing/dtos/DynamicFilterQuery.dto';

export class GetVendorCreditsQueryDto extends DynamicFilterQueryDto {
  @ApiPropertyOptional({
    description: 'Lists the open vendor credits before the closed ones',
    type: Boolean,
  })
  @IsOptional()
  @IsBoolean()
  @ToBoolean()
  groupByStatus?: boolean;
}
