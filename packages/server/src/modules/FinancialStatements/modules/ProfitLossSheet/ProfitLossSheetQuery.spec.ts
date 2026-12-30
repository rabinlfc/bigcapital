import { ProfitLossSheetQuery } from './ProfitLossSheetQuery';
import { getDefaultPLQuery } from './utils';

describe('ProfitLossSheetQuery', () => {
  const baseQuery = () => getDefaultPLQuery();

  it('enables the amount change and previous period when the percentage change is on', () => {
    const filter = Object.freeze({
      ...baseQuery(),
      previousPeriod: false,
      previousPeriodAmountChange: false,
      previousPeriodPercentageChange: true,
    });
    const query = new ProfitLossSheetQuery(filter);
    expect(query.query.previousPeriodAmountChange).toBe(true);
    expect(query.query.previousPeriod).toBe(true);
    expect(query.isPreviousPeriodChangeActive()).toBe(true);
    expect(query.isPreviousPeriodPercentageActive()).toBe(true);
    expect(query.isPreviousPeriodActive()).toBe(true);
  });

  it('enables the amount change and previous year when the percentage change is on', () => {
    const query = new ProfitLossSheetQuery({
      ...baseQuery(),
      previousYear: false,
      previousYearAmountChange: false,
      previousYearPercentageChange: true,
    });
    expect(query.query.previousYearAmountChange).toBe(true);
    expect(query.query.previousYear).toBe(true);
    expect(query.isPreviousYearChangeActive()).toBe(true);
    expect(query.isPreviousYearPercentageActive()).toBe(true);
    expect(query.isPreviousYearActive()).toBe(true);
  });

  it('enables the previous period and year when the amount change is on', () => {
    const query = new ProfitLossSheetQuery({
      ...baseQuery(),
      previousPeriod: false,
      previousPeriodAmountChange: true,
      previousYear: false,
      previousYearAmountChange: true,
    });
    expect(query.query.previousPeriod).toBe(true);
    expect(query.query.previousYear).toBe(true);
  });

  it('keeps the comparison flags disabled by default', () => {
    const query = new ProfitLossSheetQuery(baseQuery());
    expect(query.query.previousPeriod).toBe(false);
    expect(query.query.previousPeriodAmountChange).toBe(false);
    expect(query.query.previousPeriodPercentageChange).toBe(false);
    expect(query.query.previousYear).toBe(false);
    expect(query.query.previousYearAmountChange).toBe(false);
    expect(query.query.previousYearPercentageChange).toBe(false);
  });

  it('keeps the columns sorting query', () => {
    const query = new ProfitLossSheetQuery({
      ...baseQuery(),
      columnSortBy: 'total',
      sortOrder: 'desc',
    });
    expect(query.query.columnSortBy).toBe('total');
    expect(query.query.sortOrder).toBe('desc');
  });

  describe('columns date ranges', () => {
    /** Builds the query of a report that starts and ends within a month. */
    const queryBy = (
      displayColumnsBy?: string,
      fromDate = '2026-01-15',
      toDate = '2026-03-20',
    ) =>
      new ProfitLossSheetQuery({
        ...baseQuery(),
        fromDate,
        toDate,
        displayColumnsType: displayColumnsBy ? 'date_periods' : 'total',
        displayColumnsBy,
      } as ReturnType<typeof baseQuery>);

    /** Builds the date range of a period. */
    const range = (fromDate: string, toDate: string) => ({
      fromDate: new Date(`${fromDate}T00:00:00`),
      toDate: new Date(`${toDate}T00:00:00`),
    });

    it('covers the queried dates in the totals', () => {
      const query = queryBy();
      expect(query.getTotalColumnDateRange()).toEqual({
        fromDate: '2026-01-15',
        toDate: '2026-03-20',
      });
      // The 65 days before.
      expect(query.getPreviousPeriodColumnDateRange()).toEqual({
        fromDate: '2025-11-11',
        toDate: '2026-01-14',
      });
      expect(query.getPreviousYearColumnDateRange()).toEqual({
        fromDate: '2025-01-15',
        toDate: '2025-03-20',
      });
    });

    it('limits the first and last periods to the queried dates', () => {
      const query = queryBy('month');
      expect(
        [
          range('2026-01-01', '2026-01-31'),
          range('2026-02-01', '2026-02-28'),
          range('2026-03-01', '2026-03-31'),
        ].map((period) => query.getTotalColumnDateRange(period)),
      ).toEqual([
        { fromDate: '2026-01-15', toDate: '2026-01-31' },
        { fromDate: '2026-02-01', toDate: '2026-02-28' },
        { fromDate: '2026-03-01', toDate: '2026-03-20' },
      ]);
    });

    it('takes the whole months of the comparison periods', () => {
      // February 28 minus a month is January 28, the amount has all of January.
      const query = queryBy('month', '2026-02-01', '2026-03-31');
      expect(
        query.getPreviousPeriodColumnDateRange(
          range('2026-01-01', '2026-01-28'),
        ),
      ).toEqual({ fromDate: '2026-01-01', toDate: '2026-01-31' });
    });

    it('does not extend the weeks', () => {
      const query = queryBy('week');
      expect(
        query.getTotalColumnDateRange(range('2026-02-01', '2026-02-07')),
      ).toEqual({ fromDate: '2026-02-01', toDate: '2026-02-07' });
    });
  });
});
