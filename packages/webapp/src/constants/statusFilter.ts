import type { IFilterRole } from '@/components/AdvancedFilter/interfaces';

export const STATUS_FIELD_KEY = 'status';

/** Creates the table filter condition of the given bill/invoice status. */
export const createStatusFilterRole = (status: string): IFilterRole => ({
  fieldKey: STATUS_FIELD_KEY,
  comparator: 'is',
  condition: 'and',
  value: status,
});

/** Removes the status condition, the other filter conditions are kept. */
export const omitStatusFilterRole = (
  filterRoles: IFilterRole[],
): IFilterRole[] =>
  filterRoles.filter((role) => role.fieldKey !== STATUS_FIELD_KEY);
