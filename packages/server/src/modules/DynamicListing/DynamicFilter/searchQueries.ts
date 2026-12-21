import { SearchRoleCustomQuery } from './DynamicFilter.types';

/**
 * Searches the contact names of the given contact foreign key column.
 * Uses a subquery rather than a join to not conflict with the filter joins.
 * @param {string} contactIdColumn - e.g. `bills.vendor_id`.
 */
export const searchByContactName =
  (contactIdColumn: string): SearchRoleCustomQuery =>
  (builder, keyword) => {
    builder.whereIn(contactIdColumn, (query) => {
      query
        .select('contacts.id')
        .from('contacts')
        .where((q) => {
          q.where('contacts.display_name', 'LIKE', `%${keyword}%`).orWhere(
            'contacts.company_name',
            'LIKE',
            `%${keyword}%`,
          );
        });
    });
  };

/**
 * Searches the line descriptions of the given transaction type.
 * @param {string} idColumn - e.g. `bills.id`.
 * @param {string} referenceType - e.g. `Bill`.
 */
export const searchByEntryDescription =
  (idColumn: string, referenceType: string): SearchRoleCustomQuery =>
  (builder, keyword) => {
    builder.whereIn(idColumn, (query) => {
      query
        .select('items_entries.reference_id')
        .from('items_entries')
        .where('items_entries.reference_type', referenceType)
        .where('items_entries.description', 'LIKE', `%${keyword}%`);
    });
  };
