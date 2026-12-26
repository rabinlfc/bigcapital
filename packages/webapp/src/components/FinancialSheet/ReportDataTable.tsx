import { Button } from '@blueprintjs/core';
import classNames from 'classnames';
import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import intl from 'react-intl-universal';
import styled from 'styled-components';
import { DataTable, TableVirtualizedListRows } from '../Datatable';
import { fitReportColumns, getReportWidth } from './fitReportColumns';
import type { FittableColumn, ReportRow } from './fitReportColumns';
import type { DataTableProps } from '../Datatable/types';
import { NS } from '@/constants/classes';
import { useIsFittedTableScreen } from '@/hooks/useScreenSize';

interface ReportDataTableProps extends Omit<DataTableProps, 'data'> {
  data?: DataTableProps['data'];
  /**
   * Keys of the columns that small screens show first, most wanted first. The
   * first column of the report always shows.
   */
  smallScreenKeys?: string[];
  /** Height of the rows of a virtual list when `PhoneCell` takes two lines. */
  phoneRowHeight?: number;
  // Reports also hand over options of react-table.
  [option: string]: any;
}

const EMPTY_ROWS: ReportRow[] = [];

/**
 * Table of a report. On small screens it only shows the columns that fit, and
 * tells how many are left out with a button that brings them back.
 */
export function ReportDataTable({
  smallScreenKeys,
  phoneRowHeight,
  className,
  ...props
}: ReportDataTableProps) {
  const { columns, data } = props;
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [showsAll, setShowsAll] = useState(false);
  const isSmallScreen = useIsFittedTableScreen();

  useLayoutEffect(() => {
    const element = container.current;
    if (!element) return undefined;

    const measure = () => setWidth(element.clientWidth);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const fitted = useMemo(
    () =>
      fitReportColumns<FittableColumn>(columns, data ?? EMPTY_ROWS, {
        width: isSmallScreen ? width : 0,
        priorityKeys: smallScreenKeys,
      }),
    [columns, data, isSmallScreen, smallScreenKeys, width],
  );
  const isFitted = isSmallScreen && !showsAll;

  return (
    <div ref={container}>
      {fitted.columns !== columns && (
        // Some sheets are as wide as their content, so this lets them grow
        // again when the screen does.
        <div style={{ width: getReportWidth(columns), maxWidth: '100%' }} />
      )}
      {fitted.hiddenCount > 0 && (
        <ColumnsToggle>
          <Button minimal small onClick={() => setShowsAll(!showsAll)}>
            {showsAll
              ? intl.get('report.fit_columns')
              : intl.get('report.show_all_columns', {
                  count: fitted.hiddenCount,
                })}
          </Button>
        </ColumnsToggle>
      )}
      <ReportTable
        {...(props as DataTableProps)}
        columns={isFitted ? fitted.columns : columns}
        {...(isFitted && fitted.isPhone && phoneRowHeight
          ? { vListrowHeight: phoneRowHeight }
          : {})}
        className={classNames(className, {
          'report-table--fitted': isFitted,
          // Rows of a virtual list have a fixed height.
          'report-table--wraps':
            props.TableRowsRenderer !== TableVirtualizedListRows,
        })}
      />
    </div>
  );
}

const ColumnsToggle = styled.div`
  margin-bottom: 8px;
  text-align: end;
`;

const ReportTable = styled(DataTable)`
  --x-table-no-results-border-color: var(--color-separator);

  .${NS}-dark & {
    --x-table-no-results-border-color: var(--color-dark-gray5);
  }
  .table .tbody .tr.no-results:last-of-type .td {
    border-bottom: 1px solid var(--x-table-no-results-border-color);
  }
`;
