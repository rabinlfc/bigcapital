import moment from 'moment';
import intl from 'react-intl-universal';
import type {
  IFilterRole,
  IResourceField,
} from '@/components/AdvancedFilter/interfaces';
import type { QuickFilterField } from '@/constants/quickFilter';
import type { TableQuery } from '@/store/store.types';
import { getConditionTypeCompatators } from '@/components/AdvancedFilter/utils';
import { getQuickFilterRoles } from '@/constants/quickFilter';

export interface AppliedFilter {
  id: string;
  /** What the list is filtered by, such as "Status is". */
  label: string;
  value: string;
  /** Field of the record that `value` is the id of. */
  recordField?: QuickFilterField;
  /** Table query changes that remove this filter only. */
  removeQuery: Partial<TableQuery>;
}

export interface ResourceView {
  slug: string;
  name?: string;
}

/** Table query changes that remove all the filters and the sorting. */
export const CLEARED_QUERY: Partial<TableQuery> = {
  filterRoles: [],
  sortBy: [],
  searchKeyword: '',
  viewSlug: null,
};

/**
 * Formats the value of a condition the way the advanced filter shows it.
 */
const getRoleValue = (role: IFilterRole, field?: IResourceField): string => {
  const value = String(role.value);

  if (field?.fieldType === 'date') {
    return moment(value, 'YYYY/MM/DD').format(
      intl.get('date_formats.YYYY MMM DD'),
    );
  }
  const option = field?.options?.find(({ key }) => String(key) === value);
  return option?.label ?? value;
};

/**
 * Describes one condition of the advanced filter, the status or the quick filter.
 */
const getRoleFilter = (
  role: IFilterRole,
  index: number,
  filterRoles: IFilterRole[],
  fields: IResourceField[],
): AppliedFilter => {
  const id = `role-${index}`;
  const removeQuery = { filterRoles: filterRoles.filter((r) => r !== role) };

  if (getQuickFilterRoles([role]).length > 0) {
    return {
      id,
      label: intl.get(role.fieldKey),
      value: String(role.value),
      recordField: role.fieldKey as QuickFilterField,
      removeQuery,
    };
  }
  const field = fields.find(({ key }) => key === role.fieldKey);
  const comparator =
    field &&
    getConditionTypeCompatators(field.fieldType).find(
      ({ value }) => value === role.comparator,
    );
  // The conditions narrow the list unless they are joined with "or".
  const isAlternative = index > 0 && role.condition === 'or';

  return {
    id,
    label: [
      isAlternative && intl.get('or'),
      field?.name ?? role.fieldKey,
      comparator?.label.toLowerCase(),
    ]
      .filter(Boolean)
      .join(' '),
    value: getRoleValue(role, field),
    removeQuery,
  };
};

/**
 * Lists the filters and the sorting applied to a table, in the order they are
 * shown above it.
 */
export const getAppliedFilters = (
  query: Partial<TableQuery>,
  fields: IResourceField[],
  views: ResourceView[] = [],
): AppliedFilter[] => {
  const { filterRoles = [], sortBy = [], searchKeyword, viewSlug } = query;
  const filters = filterRoles.map((role, index) =>
    getRoleFilter(role, index, filterRoles, fields),
  );

  if (viewSlug) {
    const view = views.find(({ slug }) => slug === viewSlug);
    filters.unshift({
      id: 'view',
      label: intl.get('applied_filters.view'),
      value: view?.name ?? viewSlug,
      removeQuery: { viewSlug: null },
    });
  }
  if (searchKeyword) {
    filters.push({
      id: 'search',
      label: intl.get('applied_filters.search'),
      value: searchKeyword,
      removeQuery: { searchKeyword: '' },
    });
  }
  if (sortBy.length > 0) {
    const [{ id, desc }] = sortBy;
    const field = fields.find(({ key }) => key === id);
    const direction = desc ? 'descending' : 'ascending';

    filters.push({
      id: 'sort',
      label: intl.get('applied_filters.sorted_by'),
      value: `${field?.name ?? (intl.get(id) || id)}, ${intl.get(
        `applied_filters.${direction}`,
      )}`,
      removeQuery: { sortBy: [] },
    });
  }
  return filters;
};
