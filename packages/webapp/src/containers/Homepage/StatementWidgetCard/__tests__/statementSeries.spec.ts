import {
  getDefaultSelection,
  getStatementBuckets,
  getTrend,
  moveSelection,
  sumBuckets,
} from '../statementSeries';
import type { DashboardDateRange } from '../../dashboardTypes';

const year: DashboardDateRange = [new Date(2026, 0, 1), new Date(2026, 11, 31)];
const utc = (date: string) => Date.parse(date);

describe('getStatementBuckets', () => {
  it('covers a year in weeks and folds the left-over day into the last', () => {
    const buckets = getStatementBuckets([], year);

    expect(buckets).toHaveLength(52);
    expect(buckets[0]).toMatchObject({
      start: utc('2026-01-01'),
      end: utc('2026-01-07'),
    });
    expect(buckets[51]).toMatchObject({
      start: utc('2026-12-24'),
      end: utc('2026-12-31'),
    });
  });

  it('keeps every amount in the bar of its day', () => {
    const buckets = getStatementBuckets(
      [
        { date: '2026-01-01', income: 0.1, expenses: 0 },
        { date: '2026-01-07', income: 0.2, expenses: 1 },
        { date: '2026-01-08', income: 5, expenses: 0 },
        { date: '2026-12-31', income: 7, expenses: 2 },
      ],
      year,
    );

    expect(buckets[0]).toMatchObject({
      income: 0.3,
      expenses: 1,
      netProfit: -0.7,
    });
    expect(buckets[1].income).toBe(5);
    expect(buckets[51].netProfit).toBe(5);
    expect(sumBuckets(buckets)).toEqual({
      income: 12.3,
      expenses: 3,
      netProfit: 9.3,
    });
  });

  it('uses days for short ranges and calendar months for long ones', () => {
    expect(
      getStatementBuckets([], [new Date(2026, 0, 1), new Date(2026, 0, 31)]),
    ).toHaveLength(31);

    const months = getStatementBuckets(
      [],
      [new Date(2024, 0, 15), new Date(2026, 1, 10)],
    );
    expect(months).toHaveLength(26);
    expect(months[0].end).toBe(utc('2024-01-31'));
    expect(months[1].start).toBe(utc('2024-02-01'));
    expect(months[25].end).toBe(utc('2026-02-10'));
  });
});

describe('getTrend', () => {
  it('averages four bars and stops today', () => {
    const buckets = getStatementBuckets(
      [
        { date: '2026-01-01', income: 4, expenses: 0 },
        { date: '2026-01-04', income: 8, expenses: 0 },
      ],
      [new Date(2026, 0, 1), new Date(2026, 0, 7)],
    );

    expect(getTrend(buckets, 'income', new Date(2026, 0, 5))).toEqual([
      null,
      null,
      null,
      3,
      2,
      null,
      null,
    ]);
  });
});

describe('selection', () => {
  it('defaults to the latest quarter of the bars', () => {
    const buckets = getStatementBuckets([], year);

    expect(getDefaultSelection(buckets, new Date(2026, 6, 1))).toEqual([
      13, 25,
    ]);
    expect(getDefaultSelection(buckets, new Date(2026, 0, 2))).toEqual([0, 0]);
  });

  it('stays inside the chart and never inverts', () => {
    expect(moveSelection([2, 4], 'range', 20, 10)).toEqual([7, 9]);
    expect(moveSelection([2, 4], 'range', -20, 10)).toEqual([0, 2]);
    expect(moveSelection([2, 4], 'start', 20, 10)).toEqual([4, 4]);
    expect(moveSelection([2, 4], 'end', 20, 10)).toEqual([2, 9]);
  });
});
