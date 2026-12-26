import { useRef } from 'react';
import intl from 'react-intl-universal';
import { moveSelection } from './statementSeries';
import styles from './StatementWidgetCard.module.css';
import type { SelectionPart, StatementSelection } from './statementSeries';
import type { KeyboardEvent, PointerEvent } from 'react';

interface StatementRangeBrushProps {
  values: number[];
  selection: StatementSelection;
  onSelectionChange: (selection: StatementSelection) => void;
  /** Reads out the days from one bar to another. */
  formatRange: (first: number, last: number) => string;
}

interface Drag {
  part: SelectionPart;
  x: number;
  selection: StatementSelection;
}

const keyOffsets: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  PageDown: -4,
  PageUp: 4,
  Home: -Infinity,
  End: Infinity,
};

/** Miniature of the chart with a window to drag, resize or move by keyboard. */
export function StatementRangeBrush({
  values,
  selection,
  onSelectionChange,
  formatRange,
}: StatementRangeBrushProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const drag = useRef<Drag | null>(null);
  const count = values.length;
  const [first, last] = selection;

  const low = Math.min(0, ...values);
  const spread = Math.max(0, ...values) - low || 1;
  const outline = values
    .map((value, index) => `${index + 0.5},${1 - (value - low) / spread}`)
    .join(' ');

  const move = (from: StatementSelection, part: SelectionPart, by: number) => {
    const next = moveSelection(from, part, by, count);
    if (next[0] !== first || next[1] !== last) {
      onSelectionChange(next);
    }
  };
  const getDragProps = (part: SelectionPart) => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0) {
        return;
      }
      event.stopPropagation();
      event.currentTarget.setPointerCapture(event.pointerId);
      drag.current = { part, x: event.clientX, selection };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const width = trackRef.current?.clientWidth;
      if (!drag.current || !width) {
        return;
      }
      const offset = ((event.clientX - drag.current.x) / width) * count;
      move(drag.current.selection, drag.current.part, Math.round(offset));
    },
    onLostPointerCapture: () => {
      drag.current = null;
    },
  });
  const getSliderProps = (part: SelectionPart, index: number) => ({
    ...getDragProps(part),
    role: 'slider',
    tabIndex: 0,
    'aria-valuemin': part === 'end' ? first : 0,
    'aria-valuemax': part === 'start' ? last : count - 1,
    'aria-valuenow': index,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const offset = keyOffsets[event.key];
      if (offset !== undefined) {
        event.preventDefault();
        event.stopPropagation();
        move(selection, part, offset);
      }
    },
  });

  return (
    <div ref={trackRef} className={styles.brush}>
      <svg
        className={styles.brushShape}
        viewBox={`0 0 ${count} 1`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <polygon points={`0.5,1 ${outline} ${count - 0.5},1`} />
      </svg>
      <div
        className={styles.brushWindow}
        style={{
          left: `${(first / count) * 100}%`,
          width: `${((last - first + 1) / count) * 100}%`,
        }}
      >
        <div
          {...getSliderProps('range', first)}
          className={styles.brushRange}
          aria-label={intl.get('homepage.statement.range')}
          aria-valuemax={count - 1 - (last - first)}
          aria-valuetext={formatRange(first, last)}
        />
        <div
          {...getSliderProps('start', first)}
          className={styles.brushHandle}
          style={{ left: 0 }}
          aria-label={intl.get('homepage.statement.range_start')}
          aria-valuetext={formatRange(first, first)}
        />
        <div
          {...getSliderProps('end', last)}
          className={styles.brushHandle}
          style={{ left: '100%' }}
          aria-label={intl.get('homepage.statement.range_end')}
          aria-valuetext={formatRange(last, last)}
        />
      </div>
    </div>
  );
}
