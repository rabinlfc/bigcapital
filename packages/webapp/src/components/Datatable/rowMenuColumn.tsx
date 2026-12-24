import { Button, Popover } from '@blueprintjs/core';
import { createContext, useContext } from 'react';
import intl from 'react-intl-universal';
import type {
  BP_RowData,
  BP_TableProps,
} from '@bigcapitalhq/blueprintjs-react-table';
import type { ReactElement, SyntheticEvent } from 'react';
import { OutlineIcon } from '@/components/OutlineIcon';

type RowMenuRenderer = (row: { original: any }) => ReactElement | null;

/**
 * Hands the latest menu to the cells without rebuilding the columns, which
 * would close an open menu.
 */
export const RowMenuContext = createContext<RowMenuRenderer | undefined>(
  undefined,
);

// Keeps the menu from selecting cells or opening the record.
const stopPropagation = (event: SyntheticEvent) => event.stopPropagation();

function RowMenuCell({ row }: { row: { original: unknown } }) {
  const menu = useContext(RowMenuContext)?.(row);
  if (!menu) return null;

  return (
    <span
      onClick={stopPropagation}
      onMouseDown={stopPropagation}
      onPointerDown={stopPropagation}
      onContextMenu={stopPropagation}
    >
      <Popover minimal placement="bottom-end" content={menu}>
        <Button
          minimal
          small
          icon={<OutlineIcon icon="ellipsis" size={18} />}
          aria-label={intl.get('table.row_actions')}
        />
      </Popover>
    </span>
  );
}

const rowMenuColumn = {
  id: 'row_menu',
  header: '',
  size: 56,
  enableSorting: false,
  enableResizing: false,
  meta: { textAlign: 'center' },
  cell: RowMenuCell,
};

/** Adds the row menu as the last column. */
export const withRowMenuColumn = <T extends BP_RowData>(
  columns: BP_TableProps<T>['columns'],
) => [...columns, rowMenuColumn] as typeof columns;
