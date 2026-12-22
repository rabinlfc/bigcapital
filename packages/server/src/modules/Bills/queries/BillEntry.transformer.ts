import { omit } from 'lodash';
import { ItemEntryTransformer } from '@/modules/TransactionItemEntry/ItemEntry.transformer';
import { ItemEntry } from '@/modules/TransactionItemEntry/models/ItemEntry';

export class BillEntryTransformer extends ItemEntryTransformer {
  /**
   * Include these attributes to bill entry object.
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
   * Retrieves the name of the account the entry is posted to, following the
   * same account selection of the bill GL entries.
   * @param {ItemEntry} entry
   * @returns {string | undefined}
   */
  protected accountName = (entry: ItemEntry): string | undefined => {
    if (entry.item?.type === 'inventory') {
      return entry.item.inventoryAccount?.name;
    }
    return (entry.costAccount ?? entry.item?.costAccount)?.name;
  };

  /**
   * Strips the account relations, only the account name is exposed.
   */
  public transform = (entry: any) => ({
    ...omit(entry, ['costAccount']),
    ...(entry.item && {
      item: omit(entry.item, ['costAccount', 'inventoryAccount']),
    }),
  });
}
