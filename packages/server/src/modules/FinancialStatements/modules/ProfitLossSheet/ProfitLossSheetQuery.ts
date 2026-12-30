import { flow } from 'fp-ts/function';
import * as moment from 'moment';
import { merge } from 'lodash';
import { IProfitLossSheetQuery } from './ProfitLossSheet.types';
import {
  IDateRange,
  IFinancialDatePeriodsUnit,
  INumberFormatQuery,
} from '../../types/Report.types';
import { IColumnDateRange } from '../../types/Table.types';
import { DISPLAY_COLUMNS_BY } from './constants';
import { GConstructor } from '@/common/types/Constructor';
import { FinancialSheet } from '../../common/FinancialSheet';
import { FinancialDatePeriods } from '../../common/FinancialDatePeriods';
import { AccountingBasis } from '@/common/types/AccountingBasis';
import { normalizeComparisonQuery } from '../../common/normalizeComparisonQuery';

export class ProfitLossSheetQuery extends flow(FinancialDatePeriods)(
  class {} as GConstructor<FinancialSheet>,
) {
  /**
   * P&L query.
   * @param {IProfitLossSheetQuery}
   */
  public readonly query: IProfitLossSheetQuery;

  /**
   * Previous year to date.
   * @param {Date}
   */
  public readonly PYToDate: Date;
  /**
   * Previous year from date.
   * @param {Date}
   */
  public readonly PYFromDate: Date;
  /**
   * Previous period to date.
   * @param {Date}
   */
  public readonly PPToDate: Date;
  /**
   * Previous period from date.
   * @param {Date}
   */
  public readonly PPFromDate: Date;

  public basis: AccountingBasis;
  public fromDate: moment.MomentInput;
  public toDate: moment.MomentInput;
  public numberFormat: INumberFormatQuery;
  public noneZero: boolean;
  public noneTransactions: boolean;
  public accountsIds: number[];
  public displayColumnsType: 'total' | 'date_periods';
  public displayColumnsBy: string;
  public percentageColumn: boolean;
  public percentageRow: boolean;
  public percentageIncome: boolean;
  public percentageExpense: boolean;
  public previousPeriod: boolean;
  public previousPeriodAmountChange: boolean;
  public previousPeriodPercentageChange: boolean;
  public previousYear: boolean;
  public previousYearAmountChange: boolean;
  public previousYearPercentageChange: boolean;

  /**
   * Constructor method.
   * @param {IProfitLossSheetQuery} query
   */
  constructor(query: IProfitLossSheetQuery) {
    super();

    this.query = normalizeComparisonQuery(query);

    // Pervious Year (PY) Dates.
    this.PYToDate = this.getPreviousYearDate(this.query.toDate);
    this.PYFromDate = this.getPreviousYearDate(this.query.fromDate);

    // Previous Period (PP) Dates for total column..
    if (this.isTotalColumnType()) {
      const { fromDate, toDate } = this.getPPTotalDateRange(
        this.query.fromDate,
        this.query.toDate,
      );
      this.PPToDate = toDate;
      this.PPFromDate = fromDate;

      // Previous period (PP) dates for date periods columns type.
    } else if (this.isDatePeriodsColumnsType()) {
      const { fromDate, toDate } = this.getPPDatePeriodDateRange(
        this.query.fromDate,
        this.query.toDate,
        this.query.displayColumnsBy as IFinancialDatePeriodsUnit,
      );
      this.PPToDate = toDate;
      this.PPFromDate = fromDate;
    }
    return merge(this, this.query);
  }

  /**
   * Determines the given display columns type.
   * @param   {string} displayColumnsBy
   * @returns {boolean}
   */
  public isDisplayColumnsBy = (displayColumnsBy: string): boolean => {
    return this.query.displayColumnsBy === displayColumnsBy;
  };

  /**
   * Determines the given display columns by type.
   * @param   {string} displayColumnsBy
   * @returns {boolean}
   */
  public isDisplayColumnsType = (displayColumnsType: string): boolean => {
    return this.query.displayColumnsType === displayColumnsType;
  };

  /**
   * Determines whether the columns type is date periods.
   * @returns {boolean}
   */
  public isDatePeriodsColumnsType = (): boolean => {
    return this.isDisplayColumnsType(DISPLAY_COLUMNS_BY.DATE_PERIODS);
  };

  /**
   * Determines whether the columns type is total.
   * @returns {boolean}
   */
  public isTotalColumnType = (): boolean => {
    return this.isDisplayColumnsType(DISPLAY_COLUMNS_BY.TOTAL);
  };

  // --------------------------------------
  // # Columns date ranges.
  // --------------------------------------
  /**
   * Retrieves the days whose entries add up to the amounts of a column. The
   * entries never go beyond the ones that were queried, and those of the date
   * periods are grouped, e.g. by month, so that a period has whole groups only.
   * @param {IDateRange} queried - Date range of the queried entries.
   * @param {IDateRange} period - Date range of the period, all if not given.
   * @returns {IColumnDateRange}
   */
  private getColumnDateRange = (
    queried: IDateRange,
    period: IDateRange = queried,
  ): IColumnDateRange => {
    const groupBy = this.isDatePeriodsColumnsType()
      ? this.getGroupByFromDisplayColumnsBy(
          this.query.displayColumnsBy as IFinancialDatePeriodsUnit,
        )
      : 'day';
    const fromDate = moment.max(
      moment(period.fromDate),
      moment(queried.fromDate),
    );
    const toDate = moment.min(
      moment(period.toDate).endOf(groupBy as moment.unitOfTime.StartOf),
      moment(queried.toDate),
    );
    return {
      fromDate: fromDate.format('YYYY-MM-DD'),
      toDate: toDate.format('YYYY-MM-DD'),
    };
  };

  /**
   * Retrieves the entries days of the total column, or of one date period.
   * @param {IDateRange} period
   * @returns {IColumnDateRange}
   */
  public getTotalColumnDateRange = (period?: IDateRange): IColumnDateRange =>
    this.getColumnDateRange(
      {
        fromDate: this.query.fromDate as Date,
        toDate: this.query.toDate as Date,
      },
      period,
    );

  /**
   * Retrieves the entries days of the previous period (PP) column.
   * @param {IDateRange} period
   * @returns {IColumnDateRange}
   */
  public getPreviousPeriodColumnDateRange = (
    period?: IDateRange,
  ): IColumnDateRange =>
    this.getColumnDateRange(
      { fromDate: this.PPFromDate, toDate: this.PPToDate },
      period,
    );

  /**
   * Retrieves the entries days of the previous year (PY) column.
   * @param {IDateRange} period
   * @returns {IColumnDateRange}
   */
  public getPreviousYearColumnDateRange = (
    period?: IDateRange,
  ): IColumnDateRange =>
    this.getColumnDateRange(
      { fromDate: this.PYFromDate, toDate: this.PYToDate },
      period,
    );

  // --------------------------------------
  // # Previous Year (PY)
  // --------------------------------------
  /**
   * Determines the report query has previous year enabled.
   * @returns {boolean}
   */
  public isPreviousYearActive = (): boolean => {
    return this.query.previousYear;
  };

  /**
   * Determines the report query has previous year percentage change active.
   * @returns {boolean}
   */
  public isPreviousYearPercentageActive = (): boolean => {
    return this.query.previousYearPercentageChange;
  };

  /**
   * Determines the report query has previous year change active.
   * @returns {boolean}
   */
  public isPreviousYearChangeActive = (): boolean => {
    return this.query.previousYearAmountChange;
  };

  /**
   * Retrieves PY date based on the current query.
   * @returns {Date}
   */
  public getTotalPreviousYear = (): Date => {
    return this.PYFromDate;
  };

  // --------------------------------------
  // # Previous Period (PP)
  // --------------------------------------
  /**
   * Determines the report query has previous period enabled.
   * @returns {boolean}
   */
  public isPreviousPeriodActive = (): boolean => {
    return this.query.previousPeriod;
  };

  /**
   * Determines the report query has previous period percentage change active.
   * @returns {boolean}
   */
  public isPreviousPeriodPercentageActive = (): boolean => {
    return this.query.previousPeriodPercentageChange;
  };

  /**
   * Determines the report query has previous period change active.
   * @returns {boolean}
   */
  public isPreviousPeriodChangeActive = (): boolean => {
    return this.query.previousPeriodAmountChange;
  };

  /**
   * Retrieves previous period date based on the current query.
   * @returns {Date}
   */
  public getTotalPreviousPeriod = (): Date => {
    return this.PPFromDate;
  };

  // --------------------------------------
  // # Percentage vertical/horizontal.
  // --------------------------------------
  /**
   * Determines whether percentage of expenses is active.
   * @returns {boolean}
   */
  public isExpensesPercentage = (): boolean => {
    return this.query.percentageExpense;
  };

  /**
   * Determines whether percentage of income is active.
   * @returns {boolean}
   */
  public isIncomePercentage = (): boolean => {
    return this.query.percentageIncome;
  };

  /**
   * Determines whether percentage of column is active.
   * @returns {boolean}
   */
  public isColumnPercentage = (): boolean => {
    return this.query.percentageColumn;
  };

  /**
   * Determines whether percentage of row is active.
   * @returns {boolean}
   */
  public isRowPercentage = (): boolean => {
    return this.query.percentageRow;
  };
}
