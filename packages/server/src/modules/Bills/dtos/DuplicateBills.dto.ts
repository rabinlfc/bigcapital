import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsNumber, IsString } from 'class-validator';
import { IsOptional, ToNumber } from '@/common/decorators/Validators';
import {
  DUPLICATE_BILL_FIELDS,
  type DuplicateBillField,
} from '../queries/matchDuplicateBill';

export class GetDuplicateBillsQueryDto {
  @ApiProperty({ description: 'Vendor of the new bill', example: 1001 })
  @ToNumber()
  @IsInt()
  vendorId: number;

  @ApiPropertyOptional({ example: '2024-03-15' })
  @IsOptional()
  @IsDateString()
  billDate?: string;

  @ApiPropertyOptional({
    description: 'Total of the new bill, including tax and adjustments',
    example: 525.38,
  })
  @IsOptional()
  @ToNumber()
  @IsNumber()
  amount?: number;

  @ApiPropertyOptional({ example: 'BILL-2024-001' })
  @IsOptional()
  @IsString()
  billNumber?: string;

  @ApiPropertyOptional({ example: 'PO-2024-001' })
  @IsOptional()
  @IsString()
  referenceNo?: string;
}

export class DuplicateBillDto {
  @ApiProperty({ example: 1 })
  id: number;

  @ApiProperty({ type: String, nullable: true, example: 'BILL-2024-001' })
  billNumber: string | null;

  @ApiProperty({ type: String, nullable: true, example: 'PO-2024-001' })
  referenceNo: string | null;

  @ApiProperty({ example: '2024 Mar 15' })
  formattedBillDate: string;

  @ApiProperty({ example: '$525.38' })
  totalFormatted: string;

  @ApiProperty({
    enum: DUPLICATE_BILL_FIELDS,
    isArray: true,
    description: 'Fields that are the same on both bills',
  })
  matchedFields: DuplicateBillField[];
}
