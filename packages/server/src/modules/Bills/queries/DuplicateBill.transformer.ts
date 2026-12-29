import { Transformer } from '@/modules/Transformer/Transformer';
import { Bill } from '../models/Bill';

export class DuplicateBillTransformer extends Transformer {
  /**
   * Expose only what is needed to recognize the bill.
   */
  public includeAttributes = (): string[] => {
    return [
      'id',
      'billNumber',
      'referenceNo',
      'formattedBillDate',
      'totalFormatted',
      'matchedFields',
    ];
  };

  /**
   * Leave out the other attributes of the bill.
   */
  public excludeAttributes = (): string[] => {
    return ['*'];
  };

  /**
   * Formats the bill date.
   */
  protected formattedBillDate = (bill: Bill): string => {
    return this.formatDate(bill.billDate);
  };

  /**
   * Formats the bill total in the currency of the bill.
   */
  protected totalFormatted = (bill: Bill): string => {
    return this.formatMoney(bill.total, { currencyCode: bill.currencyCode });
  };
}
