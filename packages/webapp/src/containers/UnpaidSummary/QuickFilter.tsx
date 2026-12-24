import { Button, MenuItem, Popover, Spinner } from '@blueprintjs/core';
import { Select } from '@blueprintjs/select';
import React from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import type { IFilterRole } from '@/components/AdvancedFilter/interfaces';
import type { QuickFilterField } from '@/constants/quickFilter';
import { OutlineIcon } from '@/components/OutlineIcon';
import {
  getQuickFilterRoles,
  omitQuickFilterRoles,
  setQuickFilterRole,
} from '@/constants/quickFilter';
import { useAccounts, useCustomers, useVendors } from '@/hooks/query';
import { nestedArrayToflatten } from '@/utils';

const ALL_RECORDS = { page_size: 10000 };

interface FilterOption {
  id: number;
  name: string;
  hint?: string;
}

interface OptionSelectProps {
  field: QuickFilterField;
  options: FilterOption[];
  isLoading: boolean;
  value?: number;
  onChange: (id?: number) => void;
}

/** Searchable dropdown of one filter field. */
function OptionSelect({
  field,
  options,
  isLoading,
  value,
  onChange,
}: OptionSelectProps) {
  const label = intl.get(field);
  const selected = options.find((option) => option.id === value);

  return (
    <Field role="group" aria-label={label}>
      <FieldLabel>{label}</FieldLabel>
      <Select<FilterOption>
        fill
        resetOnClose
        items={options}
        itemPredicate={(query, option) =>
          `${option.name} ${option.hint ?? ''}`
            .toLowerCase()
            .includes(query.trim().toLowerCase())
        }
        itemRenderer={(option, { handleClick, handleFocus, modifiers, ref }) =>
          modifiers.matchesPredicate ? (
            <MenuItem
              key={option.id}
              ref={ref}
              roleStructure="listoption"
              text={option.name}
              label={option.hint}
              active={modifiers.active}
              selected={option.id === value}
              onClick={handleClick}
              onFocus={handleFocus}
            />
          ) : null
        }
        noResults={
          <MenuItem
            disabled
            text={isLoading ? <Spinner size={16} /> : intl.get('no_results')}
          />
        }
        inputProps={{ placeholder: intl.get('table.search') }}
        popoverProps={{
          minimal: true,
          usePortal: false,
          matchTargetWidth: true,
          // Choosing an option closes the dropdown only, not the filter panel.
          captureDismiss: true,
        }}
        onItemSelect={(option) => onChange(option.id)}
      >
        <Button
          fill
          alignText="start"
          ellipsizeText
          text={selected?.name ?? intl.get('all')}
          endIcon={<OutlineIcon icon="chevron-down" size={16} />}
        />
      </Select>
    </Field>
  );
}

type FieldSelectProps = Pick<OptionSelectProps, 'value' | 'onChange'>;

function VendorSelect(props: FieldSelectProps) {
  const { data, isLoading } = useVendors(ALL_RECORDS);
  const options = (data?.data ?? []).map((vendor) => ({
    id: vendor.id,
    name: vendor.displayName,
  }));
  return (
    <OptionSelect
      field="vendor"
      options={options}
      isLoading={isLoading}
      {...props}
    />
  );
}

function CustomerSelect(props: FieldSelectProps) {
  const { data, isLoading } = useCustomers(ALL_RECORDS);
  const options = (data?.data ?? []).map((customer) => ({
    id: customer.id,
    name: customer.displayName,
  }));
  return (
    <OptionSelect
      field="customer"
      options={options}
      isLoading={isLoading}
      {...props}
    />
  );
}

function AccountSelect(props: FieldSelectProps) {
  const { data, isLoading } = useAccounts();
  const options = nestedArrayToflatten(data ?? []).map(
    (account: { id: number; name: string; code?: string | null }) => ({
      id: account.id,
      name: account.name,
      hint: account.code ?? undefined,
    }),
  );
  return (
    <OptionSelect
      field="account"
      options={options}
      isLoading={isLoading}
      {...props}
    />
  );
}

const FIELD_SELECTS: Record<
  QuickFilterField,
  React.ComponentType<FieldSelectProps>
> = {
  vendor: VendorSelect,
  customer: CustomerSelect,
  account: AccountSelect,
};

interface QuickFilterProps {
  fields: QuickFilterField[];
  filterRoles: IFilterRole[];
  onChange: (state: { filterRoles: IFilterRole[] }) => void;
}

/**
 * Filter button next to the search box, with a searchable dropdown of each of
 * the given fields. The lists are only loaded once it's opened.
 */
export function QuickFilter({
  fields,
  filterRoles,
  onChange,
}: QuickFilterProps) {
  const activeRoles = getQuickFilterRoles(filterRoles);
  const count = activeRoles.length;
  const label = `${intl.get('filter')}: ${fields
    .map((field) => intl.get(field))
    .join(', ')}`;

  return (
    <Popover
      minimal
      placement="bottom-end"
      modifiers={{ offset: { options: { offset: [0, 4] } } }}
      content={
        <Panel>
          {fields.map((field) => {
            const FieldSelect = FIELD_SELECTS[field];
            const role = activeRoles.find((role) => role.fieldKey === field);

            return (
              <FieldSelect
                key={field}
                value={role && Number(role.value)}
                onChange={(id) =>
                  onChange({
                    filterRoles: setQuickFilterRole(filterRoles, field, id),
                  })
                }
              />
            );
          })}
          <Button
            variant="minimal"
            size="small"
            disabled={count === 0}
            text={intl.get('clear')}
            onClick={() =>
              onChange({ filterRoles: omitQuickFilterRoles(filterRoles) })
            }
          />
        </Panel>
      }
    >
      <Button
        className="dashboard__quick-filter"
        icon={<OutlineIcon icon="list-filter" size={16} />}
        text={count > 0 ? <Count>{count}</Count> : undefined}
        aria-label={count > 0 ? `${label} (${count})` : label}
        title={label}
      />
    </Popover>
  );
}

const Panel = styled.div`
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 12px;
  width: 300px;
  padding: 14px;
`;

const Field = styled.div`
  width: 100%;
`;

const FieldLabel = styled.div`
  margin-bottom: 5px;
  color: var(--color-label-secondary);
  font-size: 13px;
`;

const Count = styled.span`
  display: block;
  min-width: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: var(--color-ink);
  color: var(--color-on-ink);
  font-size: 11px;
  line-height: 18px;
  text-align: center;
`;
