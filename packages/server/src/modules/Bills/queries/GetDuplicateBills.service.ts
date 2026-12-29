import { Inject, Injectable } from '@nestjs/common';
import { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { TransformerInjectable } from '@/modules/Transformer/TransformerInjectable.service';
import { Bill } from '../models/Bill';
import type {
  DuplicateBillDto,
  GetDuplicateBillsQueryDto,
} from '../dtos/DuplicateBills.dto';
import { DuplicateBillTransformer } from './DuplicateBill.transformer';
import { matchDuplicateBill } from './matchDuplicateBill';

const MAX_DUPLICATES = 5;

@Injectable()
export class GetDuplicateBills {
  constructor(
    @Inject(Bill.name)
    private readonly billModel: TenantModelProxy<typeof Bill>,
    private readonly transformer: TransformerInjectable,
  ) {}

  /**
   * Finds the bills of the vendor that may already record the given bill, newest first.
   */
  public async getDuplicateBills({
    vendorId,
    ...newBill
  }: GetDuplicateBillsQueryDto): Promise<DuplicateBillDto[]> {
    const bills = await this.billModel()
      .query()
      .where({ vendorId })
      .orderBy('billDate', 'desc')
      .orderBy('id', 'desc');

    const duplicates = bills
      .map((bill) => ({
        ...bill.toJSON(),
        matchedFields: matchDuplicateBill(newBill, {
          billNumber: bill.billNumber,
          referenceNo: bill.referenceNo,
          billDate: bill.billDate,
          amount: bill.total,
        }),
      }))
      .filter(({ matchedFields }) => matchedFields.length)
      // The bills with the most in common are the likeliest duplicates.
      .sort((a, b) => b.matchedFields.length - a.matchedFields.length)
      .slice(0, MAX_DUPLICATES);

    return this.transformer.transform(
      duplicates,
      new DuplicateBillTransformer(),
    );
  }
}
