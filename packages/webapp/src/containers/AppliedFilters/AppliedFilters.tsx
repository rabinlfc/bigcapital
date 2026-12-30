import React from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import { CLEARED_QUERY, getAppliedFilters } from './utils';
import type { AppliedFilter, ResourceView } from './utils';
import type { IResourceField } from '@/components/AdvancedFilter/interfaces';
import type { QuickFilterField } from '@/constants/quickFilter';
import type { TableQuery } from '@/store/store.types';
import { OutlineIcon } from '@/components/OutlineIcon';
import { useAccount, useCustomer, useVendor } from '@/hooks/query';

interface FilterChipProps {
  filter: AppliedFilter;
  /** Shown instead of the filter value, once it's known. */
  name?: string;
  onRemove: () => void;
}

/** Highlighted filter with a button that removes it. */
function FilterChip({ filter, name, onRemove }: FilterChipProps) {
  const value = name ?? filter.value;

  return (
    <Chip data-testid={`applied-filter-${filter.id}`}>
      <span>
        {filter.label} <ChipValue>{value}</ChipValue>
      </span>
      <RemoveButton
        type="button"
        aria-label={intl.get('applied_filters.remove', {
          filter: `${filter.label} ${value}`,
        })}
        onClick={onRemove}
      >
        <OutlineIcon icon="x" size={12} />
      </RemoveButton>
    </Chip>
  );
}

/** Quick filter chip of a vendor, whose name is loaded by the id. */
function VendorChip(props: FilterChipProps) {
  const { data } = useVendor(Number(props.filter.value));
  return <FilterChip {...props} name={data?.displayName} />;
}

/** Quick filter chip of a customer, whose name is loaded by the id. */
function CustomerChip(props: FilterChipProps) {
  const { data } = useCustomer(Number(props.filter.value));
  return <FilterChip {...props} name={data?.displayName} />;
}

/** Quick filter chip of an account, whose name is loaded by the id. */
function AccountChip(props: FilterChipProps) {
  const { data } = useAccount(Number(props.filter.value));
  return <FilterChip {...props} name={data?.name} />;
}

const RECORD_CHIPS: Record<
  QuickFilterField,
  React.ComponentType<FilterChipProps>
> = {
  vendor: VendorChip,
  customer: CustomerChip,
  account: AccountChip,
};

interface AppliedFiltersProps {
  query: Partial<TableQuery>;
  setQuery: (query: Partial<TableQuery>) => void;
  fields: IResourceField[];
  views?: ResourceView[];
}

/**
 * Row above a table that highlights the filters and the sorting it's showing,
 * each of them can be removed. They are kept when leaving the page, so it also
 * tells why some records are missing after coming back.
 */
export function AppliedFilters({
  query,
  setQuery,
  fields,
  views,
}: AppliedFiltersProps) {
  const filters = getAppliedFilters(query, fields, views);

  if (filters.length === 0) return null;

  return (
    <Root role="group" aria-label={intl.get('applied_filters.label')}>
      {filters.map((filter) => {
        const RecordChip = filter.recordField
          ? RECORD_CHIPS[filter.recordField]
          : FilterChip;

        return (
          <RecordChip
            key={filter.id}
            filter={filter}
            onRemove={() => setQuery(filter.removeQuery)}
          />
        );
      })}
      <ClearButton type="button" onClick={() => setQuery(CLEARED_QUERY)}>
        {intl.get('applied_filters.clear_all')}
      </ClearButton>
    </Root>
  );
}

const Root = styled.div`
  display: flex;
  flex: none;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 12px;
  border-bottom: 1px solid var(--color-separator);
`;

const Chip = styled.span`
  display: inline-flex;
  align-items: center;
  gap: 2px;
  max-width: 100%;
  padding: 0 3px 0 10px;
  border-radius: 999px;
  background: var(--color-accent-soft);
  color: var(--color-accent);
  font-size: 13px;
  line-height: 24px;

  > span {
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
`;

const ChipValue = styled.strong`
  font-weight: 600;
`;

const RemoveButton = styled.button`
  display: inline-flex;
  flex: none;
  align-items: center;
  justify-content: center;
  width: 20px;
  height: 20px;
  padding: 0;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: inherit;
  cursor: pointer;

  &:hover {
    background: color-mix(in srgb, var(--color-accent) 16%, transparent);
  }
`;

const ClearButton = styled.button`
  height: 24px;
  padding: 0 8px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--color-label-secondary);
  font: inherit;
  font-size: 13px;
  cursor: pointer;

  &:hover {
    background: var(--color-fill-hover);
    color: var(--color-label);
  }
`;
