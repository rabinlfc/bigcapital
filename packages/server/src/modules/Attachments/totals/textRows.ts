/** A piece of text and its box on the page, measured from the top left corner. */
export interface PositionedText {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

/** Neighbouring words of one row, without the wide gap that separates columns. */
export interface TextCell {
  text: string;
  left: number;
  right: number;
}

export type TextRow = TextCell[];

/** Share of the text height that two items may be apart and still share a row. */
const ROW_TOLERANCE = 0.5;
/** Gaps below this share of the text height are kerning inside one word. */
const WORD_GAP = 0.15;
/** Gaps above this share of the text height separate two columns. */
const COLUMN_GAP = 1.2;

/**
 * Rebuilds the rows a person sees, since PDF text is often stored in another order.
 */
export function buildTextRows(items: PositionedText[]): TextRow[] {
  const lines: { center: number; items: PositionedText[] }[] = [];
  const visible = items.filter(
    /** Ignore the blank items that PDF producers emit between words. */
    (item) => item.text.trim() && item.height > 0,
  );
  const centerOf = /** Locate the vertical middle of an item. */ (
    item: PositionedText,
  ) => item.y + item.height / 2;

  for (const item of visible.sort((a, b) => centerOf(a) - centerOf(b))) {
    const line = lines[lines.length - 1];
    const previous = line?.items[line.items.length - 1];
    const tolerance =
      ROW_TOLERANCE * Math.min(item.height, previous?.height ?? 0);

    if (line && centerOf(item) - line.center <= tolerance) {
      line.items.push(item);
      line.center +=
        (centerOf(item) - line.center) / Math.max(line.items.length, 1);
    } else {
      lines.push({ center: centerOf(item), items: [item] });
    }
  }
  return lines.map((line) => joinCells(line.items));
}

/**
 * Joins the words of one row into cells, split at the wide gaps between columns.
 */
function joinCells(items: PositionedText[]): TextRow {
  const cells: TextRow = [];

  for (const item of items.sort((a, b) => a.x - b.x)) {
    const text = item.text.replace(/\s+/g, ' ');
    const cell = cells[cells.length - 1];
    const gap = cell ? item.x - cell.right : Infinity;

    if (gap > COLUMN_GAP * item.height) {
      cells.push({ text, left: item.x, right: item.x + item.width });
      continue;
    }
    cell.text += gap > WORD_GAP * item.height ? ` ${text}` : text;
    cell.right = Math.max(cell.right, item.x + item.width);
  }
  return cells.map((cell) => ({
    ...cell,
    text: cell.text.replace(/\s+/g, ' ').trim(),
  }));
}
