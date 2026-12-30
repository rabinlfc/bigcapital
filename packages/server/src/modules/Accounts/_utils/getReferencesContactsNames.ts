import { groupBy, uniqBy } from 'lodash';
import type { TenantModelProxy } from '@/modules/System/models/TenantBaseModel';
import { getReferenceKey } from '../AccountTransaction.transformer';
import type { AccountTransaction } from '../models/AccountTransaction.model';

/**
 * Retrieves the contacts names of the entries that don't have a contact. Only
 * the receivable or payable entry of a bill or invoice has its contact, so
 * it's taken from the other entries of the same transaction.
 * @param {TenantModelProxy<typeof AccountTransaction>} accountTransaction
 * @param {AccountTransaction[]} transactions
 * @returns {Promise<Map<string, string>>} - The names by the reference key.
 */
export const getReferencesContactsNames = async (
  accountTransaction: TenantModelProxy<typeof AccountTransaction>,
  transactions: AccountTransaction[],
): Promise<Map<string, string>> => {
  const references = uniqBy(
    transactions.filter((entry) => !entry.contactId && entry.referenceId),
    getReferenceKey,
  );
  if (references.length === 0) return new Map();

  const entries = await accountTransaction()
    .query()
    .distinct('referenceType', 'referenceId', 'contactId')
    .whereNotNull('contactId')
    .whereIn(
      ['referenceType', 'referenceId'],
      references.map((entry) => [entry.referenceType, entry.referenceId]),
    )
    .withGraphFetched('contact');

  // A manual journal may have many contacts, none of them is the one then.
  const names = new Map<string, string>();

  Object.values<AccountTransaction[]>(
    groupBy(entries, getReferenceKey),
  ).forEach((group) => {
    if (group.length === 1 && group[0].contact) {
      names.set(getReferenceKey(group[0]), group[0].contact.displayName);
    }
  });
  return names;
};
