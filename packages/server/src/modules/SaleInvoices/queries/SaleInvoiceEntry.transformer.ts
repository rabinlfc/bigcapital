import { ItemEntryTransformer } from '@/modules/TransactionItemEntry/ItemEntry.transformer';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';

export class SaleInvoiceEntryTransformer extends ItemEntryTransformer {
  /**
   * Include these attributes to sale invoice entry object.
   * @returns {Array}
   */
  public includeAttributes = (): string[] => {
    return [
      'quantityFormatted',
      'rateFormatted',
      'discountFormatted',
      'totalFormatted',
      'accountName',
    ];
  };

  /**
   * Exclude the account relation, only the account name is exposed.
   * @returns {Array}
   */
  public excludeAttributes = (): string[] => {
    return ['sellAccount'];
  };

  /**
   * Retrieves the name of the income account the entry is posted to.
   * @param {ItemEntry} entry
   * @returns {string | undefined}
   */
  protected accountName = (entry: ItemEntry): string | undefined => {
    return entry.sellAccount?.name;
  };
}
