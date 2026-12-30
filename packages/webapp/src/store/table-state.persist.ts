import { isEmpty, omitBy, pick } from 'lodash';
import { createTransform } from 'redux-persist';
import type { TableQuery } from './store.types';
import { getCookie } from '@/utils';

/** Parts of the table query kept across page loads, the pagination is not. */
const PERSISTED_QUERY_KEYS = [
  'filterRoles',
  'sortBy',
  'searchKeyword',
  'viewSlug',
] as const;

interface PersistedTableState {
  owner: string;
  query: Partial<TableQuery>;
}

/**
 * Identifies the signed-in user and organization. The filters hold the ids of
 * vendors, customers and accounts, which mean nothing in another organization.
 */
const getTableStateOwner = (): string =>
  [
    getCookie('organization_id', ''),
    getCookie('authenticated_user_id', ''),
  ].join(':');

/**
 * Persists the filters and the sorting of a list for the current user and
 * organization. Anyone else starts with the default table query.
 */
export const createTableStateTransform = (
  defaultTableQuery: Partial<TableQuery>,
) =>
  createTransform<Partial<TableQuery>, PersistedTableState>(
    (tableState) => ({
      owner: getTableStateOwner(),
      query: omitBy(pick(tableState, PERSISTED_QUERY_KEYS), isEmpty),
    }),
    (persisted) =>
      persisted?.owner === getTableStateOwner()
        ? { ...defaultTableQuery, ...persisted.query }
        : defaultTableQuery,
    { whitelist: ['tableState'] },
  );
