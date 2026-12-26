import { fitReportColumns } from '../fitReportColumns';
import type { FittableColumn, ReportRow } from '../fitReportColumns';

const PHONE = 327;
const TABLET = 700;

const name: FittableColumn = { key: 'name', accessor: 'name', width: 300 };
const amount = (key: string): FittableColumn => ({
  key,
  Header: key,
  accessor: key,
  align: 'right',
  width: 150,
});
const months = Array.from({ length: 12 }, (_, i) => amount(`date-range-${i}`));

const keysOf = (columns: FittableColumn[]) => columns.map(({ key }) => key);
const widthOf = (columns: FittableColumn[]): number =>
  columns.reduce(
    (sum, column) =>
      sum + (column.columns ? widthOf(column.columns) : (column.width ?? 0)),
    0,
  );

describe('fitReportColumns', () => {
  it('keeps the columns as they are when all of them fit', () => {
    const columns = [name, amount('total')];
    const fitted = fitReportColumns(columns, [], { width: 450 });

    expect(fitted.columns).toBe(columns);
    expect(fitted.hiddenCount).toBe(0);
  });

  it('shows the name and the most wanted amounts, in the usual order', () => {
    const rows = [{ debit: '$1,000.00', credit: '$1.00', total: '$999.00' }];
    const { columns, hiddenCount } = fitReportColumns(
      [name, amount('debit'), amount('credit'), amount('total')],
      rows as ReportRow[],
      { width: 280, priorityKeys: ['total', 'debit'] },
    );

    expect(keysOf(columns)).toEqual(['name', 'debit', 'total']);
    expect(hiddenCount).toBe(1);
    expect(widthOf(columns)).toBe(280);
  });

  it('makes room for the longest amount, also of a nested row', () => {
    const long = '-$123,456,789.00';
    const rows = [{ total: '1', children: [{ total: long }] }];
    const { columns } = fitReportColumns(
      [name, amount('total')],
      rows as ReportRow[],
      { width: PHONE },
    );

    expect(columns[1].width).toBeGreaterThan(long.length * 7.4);
    expect(widthOf(columns)).toBe(PHONE);
  });

  it('widens an amount that its usual width would cut', () => {
    const rows = [{ total: '-$123,456,789,012.00' }] as ReportRow[];
    const { columns, hiddenCount } = fitReportColumns(
      [name, amount('total')],
      rows,
      { width: 450 },
    );

    expect(columns[1].width).toBeGreaterThan(150);
    expect(hiddenCount).toBe(0);
  });

  it('leaves out texts that are not asked for on phones', () => {
    const text = (key: string) => ({ key, accessor: key, width: 120 });
    const columns = [name, text('user'), text('action'), amount('total')];
    const options = { priorityKeys: ['total'] };

    expect(
      keysOf(
        fitReportColumns(columns, [], { ...options, width: PHONE }).columns,
      ),
    ).toEqual(['name', 'total']);
    expect(
      keysOf(fitReportColumns(columns, [], { ...options, width: 650 }).columns),
    ).toEqual(['name', 'user', 'action', 'total']);
  });

  it('shows the latest months with figures', () => {
    const row = Object.fromEntries(
      months.map(({ key }, i) => [key, i < 6 ? '1,000.00' : '0.00']),
    );
    const { columns } = fitReportColumns([name, ...months], [row] as any, {
      width: PHONE,
    });

    expect(keysOf(columns)).toEqual(['name', 'date-range-4', 'date-range-5']);
  });

  it('drops the groups whose columns are all left out', () => {
    const period = (index: number): FittableColumn => ({
      key: `period-${index}`,
      columns: [amount(`budget_${index}`), amount(`actual_${index}`)],
    });
    const total: FittableColumn = {
      key: 'total',
      columns: [amount('total_budget'), amount('total_actual')],
    };
    const { columns, hiddenCount } = fitReportColumns(
      [name, period(1), period(2), total],
      [],
      { width: PHONE, priorityKeys: ['total_actual', 'total_budget'] },
    );

    expect(keysOf(columns)).toEqual(['name', 'total']);
    expect(hiddenCount).toBe(4);
  });

  it('always shows the most wanted amount', () => {
    const rows = [{ total: '-$123,456,789,012.00' }] as ReportRow[];
    const { columns } = fitReportColumns([name, amount('total')], rows, {
      width: 200,
    });

    expect(keysOf(columns)).toEqual(['name', 'total']);
    expect(widthOf(columns)).toBe(200);
  });

  it('uses the cell for phones only there', () => {
    const PhoneCell = () => null;
    const columns = [{ ...name, PhoneCell }, ...months];

    expect(
      fitReportColumns(columns, [], { width: PHONE }).columns[0].Cell,
    ).toBe(PhoneCell);
    expect(
      fitReportColumns(columns, [], { width: TABLET }).columns[0].Cell,
    ).toBeUndefined();
  });
});
