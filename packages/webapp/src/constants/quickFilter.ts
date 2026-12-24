import type { IFilterRole } from '@/components/AdvancedFilter/interfaces';

export type QuickFilterField = 'vendor' | 'customer' | 'account';

/** Condition set by the quick filter, the value is the id of the record. */
interface QuickFilterRole extends IFilterRole {
  isQuickFilter: true;
}

const isQuickFilterRole = (role: IFilterRole): role is QuickFilterRole =>
  'isQuickFilter' in role;

export const getQuickFilterRoles = (filterRoles: IFilterRole[]) =>
  filterRoles.filter(isQuickFilterRole);

/** Conditions that are managed by the advanced filter. */
export const omitQuickFilterRoles = (filterRoles: IFilterRole[]) =>
  filterRoles.filter((role) => !isQuickFilterRole(role));

/** Replaces the advanced conditions, the quick filter is kept. */
export const replaceAdvancedFilterRoles = (
  filterRoles: IFilterRole[],
  advancedRoles: IFilterRole[],
): IFilterRole[] => [...advancedRoles, ...getQuickFilterRoles(filterRoles)];

/**
 * Sets the quick filter of the given field, or removes it if no id is given.
 * The conditions are evaluated in order, so being the last one it narrows the
 * result of all the others, including the "or" ones.
 */
export const setQuickFilterRole = (
  filterRoles: IFilterRole[],
  fieldKey: QuickFilterField,
  id?: number,
): IFilterRole[] => {
  const otherRoles = filterRoles.filter(
    (role) => !(isQuickFilterRole(role) && role.fieldKey === fieldKey),
  );
  if (id === undefined) return otherRoles;

  const role: QuickFilterRole = {
    fieldKey,
    comparator: 'equal',
    condition: 'and',
    value: String(id),
    isQuickFilter: true,
  };
  return [...otherRoles, role];
};
