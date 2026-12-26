import { fitColumns } from '../fitColumns';

const columns = [
  { id: 'date', size: 150 },
  { id: 'vendor', size: 260 },
  { id: 'number', size: 200 },
  { id: 'amount', size: 150 },
  { id: 'status', size: 200 },
  { id: 'row_menu', size: 56, enableResizing: false },
];
const options = {
  rowHeaderWidth: 0,
  selectionWidth: 48,
  fitsScreen: true,
  smallScreenColumns: { date: 76, vendor: 90, status: 86, amount: 99 },
};
const ids = (items: Array<{ id: string }>) => items.map(({ id }) => id);
const width = (items: Array<{ size: number }>) =>
  items.reduce((total, { size }) => total + size, 0);

describe('fitColumns', () => {
  it('keeps the listed columns, in their order, on a phone', () => {
    const result = fitColumns(columns, { ...options, tableWidth: 349 });

    expect(ids(result.columns)).toEqual(['date', 'vendor', 'status', 'amount']);
    expect(width(result.columns)).toBe(349);
    expect(result.isNarrow).toBe(true);
  });

  it('keeps the checkboxes and the row menu on a tablet', () => {
    const result = fitColumns(columns, { ...options, tableWidth: 718 });

    expect(ids(result.columns)).toEqual([
      'date',
      'vendor',
      'status',
      'amount',
      'row_menu',
    ]);
    expect(width(result.columns)).toBe(718 - 48);
    expect(result.columns[4].size).toBe(56);
    expect(result.isNarrow).toBe(false);
  });

  it('shrinks all the columns on a large tablet', () => {
    const result = fitColumns(columns, { ...options, tableWidth: 1010 });

    expect(ids(result.columns)).toEqual(ids(columns));
    expect(width(result.columns)).toBe(1010 - 48);
  });

  it('keeps all the columns that have room', () => {
    const few = columns.slice(0, 2);
    const result = fitColumns(few, { ...options, tableWidth: 718 });

    expect(ids(result.columns)).toEqual(['date', 'vendor']);
  });

  it('ignores the picked widths on small screens only', () => {
    const columnSizing = { vendor: 900 };
    const small = fitColumns(columns, {
      ...options,
      columnSizing,
      tableWidth: 349,
    });
    const large = fitColumns(columns, {
      ...options,
      columnSizing,
      fitsScreen: false,
      tableWidth: 1168,
    });

    expect(width(small.columns)).toBe(349);
    expect(large.columns).toEqual(columns);
  });

  it('leaves hidden columns out of the width', () => {
    const result = fitColumns(columns, {
      ...options,
      columnVisibility: { status: false },
      tableWidth: 349,
    });

    expect(width(result.columns.filter(({ id }) => id !== 'status'))).toBe(349);
  });
});
