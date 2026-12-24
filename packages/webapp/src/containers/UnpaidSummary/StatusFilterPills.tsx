import intl from 'react-intl-universal';
import styled from 'styled-components';
import type { IFilterRole } from '@/components/AdvancedFilter/interfaces';
import {
  STATUS_FIELD_KEY,
  createStatusFilterRole,
  omitStatusFilterRole,
} from '@/constants/statusFilter';

const STATUSES = ['paid', 'unpaid', 'overdue', 'draft'];

interface StatusFilterPillsProps {
  filterRoles: IFilterRole[];
  onChange: (state: { filterRoles: IFilterRole[] }) => void;
}

/**
 * Pills that filter the bills/invoices table by the status. Clicking the active
 * pill goes back to all of them, the other filter conditions are kept.
 */
export function StatusFilterPills({
  filterRoles,
  onChange,
}: StatusFilterPillsProps) {
  const activeStatus = filterRoles.find(
    (role) => role.fieldKey === STATUS_FIELD_KEY,
  )?.value;

  const selectStatus = (status?: string) => {
    const otherRoles = omitStatusFilterRole(filterRoles);
    onChange({
      filterRoles: status
        ? [...otherRoles, createStatusFilterRole(status)]
        : otherRoles,
    });
  };

  return (
    <Root role="group" aria-label={intl.get('status')}>
      <Pill
        type="button"
        aria-pressed={!activeStatus}
        onClick={() => selectStatus()}
      >
        {intl.get('all')}
      </Pill>
      {STATUSES.map((status) => {
        const isActive = activeStatus === status;
        return (
          <Pill
            key={status}
            type="button"
            aria-pressed={isActive}
            onClick={() => selectStatus(isActive ? undefined : status)}
          >
            {intl.get(status)}
          </Pill>
        );
      })}
    </Root>
  );
}

const Root = styled.div`
  display: flex;
  flex: none;
  align-items: center;
  gap: 4px;
  padding: 0 4px;
`;

const Pill = styled.button`
  height: 28px;
  padding: 0 11px;
  border: 1px solid var(--color-separator);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-label-secondary);
  font: inherit;
  font-size: 13px;
  white-space: nowrap;
  cursor: pointer;
  transition:
    background-color var(--motion-fast) var(--ease-standard),
    color var(--motion-fast) var(--ease-standard);

  &:hover {
    background: var(--color-fill-hover);
    color: var(--color-label);
  }

  &[aria-pressed='true'] {
    border-color: var(--color-ink);
    background: var(--color-ink);
    color: var(--color-on-ink);
  }
`;
