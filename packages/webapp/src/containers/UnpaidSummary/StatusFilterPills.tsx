import { Intent, Tag } from '@blueprintjs/core';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import type { IFilterRole } from '@/components/AdvancedFilter/interfaces';
import {
  STATUS_FIELD_KEY,
  createStatusFilterRole,
  omitStatusFilterRole,
} from '@/constants/statusFilter';

const STATUS_PILLS = [
  { status: 'overdue', intent: Intent.DANGER },
  { status: 'paid', intent: Intent.SUCCESS },
];

interface StatusFilterPillsProps {
  filterRoles: IFilterRole[];
  onChange: (filterRoles: IFilterRole[]) => void;
}

/**
 * Pills that filter the bills/invoices table by the status. Clicking the active
 * pill clears the status filter, the other filter conditions are kept.
 */
export function StatusFilterPills({
  filterRoles,
  onChange,
}: StatusFilterPillsProps) {
  const isActive = (status: string) =>
    filterRoles.some(
      (role) => role.fieldKey === STATUS_FIELD_KEY && role.value === status,
    );

  const handleClick = (status: string) => () => {
    const otherRoles = omitStatusFilterRole(filterRoles);

    onChange(
      isActive(status)
        ? otherRoles
        : [...otherRoles, createStatusFilterRole(status)],
    );
  };

  return (
    <Root>
      {STATUS_PILLS.map(({ status, intent }) => (
        <Tag
          key={status}
          round
          interactive
          minimal={!isActive(status)}
          intent={intent}
          aria-pressed={isActive(status)}
          onClick={handleClick(status)}
        >
          {intl.get(status)}
        </Tag>
      ))}
    </Root>
  );
}

const Root = styled.div`
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 0 4px;
`;
