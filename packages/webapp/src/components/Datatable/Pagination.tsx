import { Button, MenuItem } from '@blueprintjs/core';
import { Select } from '@blueprintjs/select';
import { range, sortBy, uniq } from 'lodash';
import intl from 'react-intl-universal';
import styles from './Pagination.module.scss';
import { getPaginationRowRange } from './paginationRowRange';
import { OutlineIcon } from '@/components/OutlineIcon';

const DEFAULT_PAGE_SIZES = [20, 30, 50, 75, 100, 150];
const MAX_PAGE_BUTTONS = 5;

interface PaginationChangePayload {
  page: number;
  pageSize: number;
}

interface PaginationProps {
  /** One-based page number. */
  currentPage: number;
  /** Total rows of all pages; the last page is unknown without it. */
  total?: number;
  size: number;
  pageSizesOption?: number[];
  onPageChange?: (payload: PaginationChangePayload) => void;
  onPageSizeChange?: (payload: PaginationChangePayload) => void;
}

/** Page numbers around the current page. */
const getVisiblePages = (currentPage: number, totalPages: number) => {
  const lastStart = Math.max(1, totalPages - MAX_PAGE_BUTTONS + 1);
  const start = Math.min(
    Math.max(1, currentPage - Math.floor(MAX_PAGE_BUTTONS / 2)),
    lastStart,
  );
  return range(start, Math.min(totalPages, start + MAX_PAGE_BUTTONS - 1) + 1);
};

/** Table footer: the visible rows, the page size and the page buttons. */
export function Pagination({
  currentPage,
  total,
  size,
  pageSizesOption = DEFAULT_PAGE_SIZES,
  onPageChange,
  onPageSizeChange,
}: PaginationProps) {
  const totalPages =
    total === undefined ? undefined : Math.max(1, Math.ceil(total / size));
  const pages =
    totalPages === undefined
      ? [currentPage]
      : getVisiblePages(currentPage, totalPages);

  const goToPage = (page: number) => onPageChange?.({ page, pageSize: size });

  return (
    <div className={styles.root}>
      {total !== undefined && (
        <span className={styles.summary}>
          {intl.get('showing_current_page_to_total', {
            ...getPaginationRowRange(currentPage, size, total),
            total,
          })}
        </span>
      )}
      <div className={styles.pageSize}>
        <span>{intl.get('table.rows_per_page')}</span>
        <Select<number>
          filterable={false}
          items={sortBy(uniq([...pageSizesOption, size]))}
          itemRenderer={(item, { handleClick, handleFocus, id, modifiers }) => (
            <MenuItem
              key={item}
              id={id}
              active={modifiers.active}
              disabled={modifiers.disabled}
              onClick={handleClick}
              onFocus={handleFocus}
              roleStructure="listoption"
              selected={item === size}
              text={item}
            />
          )}
          onItemSelect={(pageSize) => {
            if (pageSize !== size) onPageSizeChange?.({ pageSize, page: 1 });
          }}
          popoverProps={{ minimal: true, placement: 'top-end' }}
          popoverTargetProps={{ 'aria-label': intl.get('table.rows_per_page') }}
        >
          <Button
            small
            className={styles.pageSizeButton}
            text={size}
            endIcon={<OutlineIcon icon="chevron-down" size={14} />}
          />
        </Select>
      </div>
      <nav className={styles.pages}>
        <button
          type="button"
          className={styles.step}
          aria-label={intl.get('table.previous_page')}
          disabled={currentPage <= 1}
          onClick={() => goToPage(currentPage - 1)}
        >
          <OutlineIcon icon="chevron-left" size={16} />
          {intl.get('previous')}
        </button>
        {pages.map((page) => (
          <button
            key={page}
            type="button"
            className={styles.page}
            aria-current={page === currentPage ? 'page' : undefined}
            onClick={() => page !== currentPage && goToPage(page)}
          >
            {page}
          </button>
        ))}
        <button
          type="button"
          className={styles.step}
          aria-label={intl.get('table.next_page')}
          disabled={totalPages !== undefined && currentPage >= totalPages}
          onClick={() => goToPage(currentPage + 1)}
        >
          {intl.get('next')}
          <OutlineIcon icon="chevron-right" size={16} />
        </button>
      </nav>
    </div>
  );
}
