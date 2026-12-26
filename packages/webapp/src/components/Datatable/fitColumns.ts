const DEFAULT_COLUMN_SIZE = 150;
/** How much all the columns shrink at most, before some are left out. */
const MIN_SHRINK = 0.85;
/** Narrower tables have no room for the checkboxes and the row menu. */
const NARROW_TABLE_WIDTH = 600;

/**
 * Columns kept by a table that has no room for all of them, in display order.
 * The values are their relative widths on phones, or the width in pixels of the
 * columns that can't be resized. Phones show the row menu if it's listed.
 */
export type SmallScreenColumns = Record<string, number>;

interface SizedColumn {
  id?: string;
  accessorKey?: unknown;
  size?: number;
  enableResizing?: boolean;
}

interface FitColumnsOptions {
  tableWidth: number;
  /** Width taken by the row headers. */
  rowHeaderWidth: number;
  /** Width taken by the checkboxes. */
  selectionWidth: number;
  /** Widths the user picked; those columns keep them. */
  columnSizing?: Record<string, number>;
  columnVisibility?: Record<string, boolean>;
  /** Never scrolls sideways, instead of keeping the column sizes. */
  fitsScreen: boolean;
  smallScreenColumns?: SmallScreenColumns;
}

const getColumn = (definition: unknown) => {
  const column = definition as SizedColumn;
  return {
    id: column.id ?? String(column.accessorKey),
    size: column.size ?? DEFAULT_COLUMN_SIZE,
    canResize: column.enableResizing !== false,
  };
};

/**
 * Sizes the columns to fill the table, in proportion to their sizes. On large
 * screens they never shrink below their size, a narrow table scrolls instead.
 * On small screens the table drops to its `smallScreenColumns` when it has no
 * room for all of them, and always fits.
 */
export function fitColumns<T>(
  columns: readonly T[],
  {
    tableWidth,
    rowHeaderWidth,
    selectionWidth,
    columnSizing,
    columnVisibility,
    fitsScreen,
    smallScreenColumns,
  }: FitColumnsOptions,
): { columns: T[]; isNarrow: boolean } {
  const isVisible = (id: string) => columnVisibility?.[id] !== false;
  const isNarrow =
    fitsScreen && tableWidth > 0 && tableWidth < NARROW_TABLE_WIDTH;
  const available =
    tableWidth - rowHeaderWidth - (isNarrow ? 0 : selectionWidth);

  let shown = [...columns];
  if (fitsScreen && smallScreenColumns && tableWidth > 0) {
    const fullWidth = columns
      .map(getColumn)
      .filter(({ id }) => isVisible(id))
      .reduce((total, { size }) => total + size, 0);

    if (fullWidth * MIN_SHRINK > available) {
      const byId = new Map(columns.map((item) => [getColumn(item).id, item]));
      const ids = Object.keys(smallScreenColumns);
      if (!isNarrow && !ids.includes('row_menu')) ids.push('row_menu');

      shown = ids.flatMap((id) => {
        const definition = byId.get(id);
        if (!definition) return [];
        const size = isNarrow
          ? smallScreenColumns[id]
          : getColumn(definition).size;
        return [{ ...definition, size }];
      });
    }
  }

  const sizes = shown.map((definition) => {
    const { id, size, canResize } = getColumn(definition);
    const pickedSize = fitsScreen ? undefined : columnSizing?.[id];
    return {
      size: pickedSize ?? size,
      isVisible: isVisible(id),
      isFlexible: isVisible(id) && pickedSize === undefined && canResize,
    };
  });
  const sum = (items: typeof sizes) =>
    items.reduce((total, { size }) => total + size, 0);

  const spare = available - sum(sizes.filter((item) => item.isVisible));
  const flexible = sum(sizes.filter((item) => item.isFlexible));
  const keepsSizes = spare === 0 || (spare < 0 && !fitsScreen);
  if (tableWidth === 0 || keepsSizes || flexible === 0) {
    return { columns: shown, isNarrow };
  }

  // Running totals, so that the rounded widths add up to the exact width.
  let passed = 0;
  let given = 0;
  const fitted = shown.map((definition, index) => {
    const { size, isFlexible } = sizes[index];
    if (!isFlexible) return definition;
    passed += size;
    const extra = Math.round((spare * passed) / flexible) - given;
    given += extra;
    return { ...definition, size: size + extra };
  });
  return { columns: fitted, isNarrow };
}
