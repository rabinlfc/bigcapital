import type { FilePart, TextPart } from 'ai';

// The package is ESM with an `exports` map, which the classic module resolution
// of the server can't find the types of.
type Unpdf = typeof import('unpdf/dist/index.mjs');

export interface PdfTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

// A page with less visible text than this is read as an image, e.g. a scan.
const MIN_PAGE_TEXT_LENGTH = 50;

// The images of the pages fill the context of a local model quickly.
const MAX_IMAGE_PAGES = 5;
const PAGE_IMAGE_WIDTH = 1240;

/**
 * Joins the text of a page to rows as they are printed, so the amounts stay
 * next to their descriptions. Wide gaps are kept to tell the columns apart.
 */
export function joinPdfTextItems(items: PdfTextItem[]): string {
  const rows: PdfTextItem[][] = [];
  const printed = items
    .filter(({ str }) => str.trim())
    .sort((a, b) => b.y - a.y);

  for (const item of printed) {
    const row = rows[rows.length - 1];

    if (row && Math.abs(row[0].y - item.y) < row[0].fontSize / 2) {
      row.push(item);
    } else {
      rows.push([item]);
    }
  }
  return rows
    .map((row) => {
      let end: number | null = null;

      return row
        .sort((a, b) => a.x - b.x)
        .map(({ str, x, width, fontSize }) => {
          const gap = end === null ? 0 : x - end;
          end = x + width;

          if (gap > fontSize) return `    ${str}`;
          return gap > fontSize * 0.15 ? ` ${str}` : str;
        })
        .join('');
    })
    .join('\n');
}

/**
 * Converts the PDF to message parts for the models that don't accept PDF files:
 * the text of each page, or its image if the page is scanned. Reads all the pages
 * unless `maxPages` is given.
 */
export async function convertPdfToParts(
  body: Uint8Array,
  { maxPages = Infinity }: { maxPages?: number } = {},
): Promise<Array<TextPart | FilePart>> {
  // Loaded on demand, only the local models need them.
  // eslint-disable-next-line @typescript-eslint/no-var-requires
  const unpdf: Unpdf = require('unpdf');

  // PDF.js takes over the memory of the given array, and rejects a Buffer.
  const pdf = await unpdf.getDocumentProxy(Uint8Array.from(body));

  try {
    const { pages } = await unpdf.inspectPages(pdf);
    const { items } = await unpdf.extractTextItems(pdf);

    const isScanned = pages
      .slice(0, maxPages)
      .map(
        ({ textLength, invisibleTextLength }) =>
          textLength - invisibleTextLength < MIN_PAGE_TEXT_LENGTH,
      );
    // Fails instead of leaving pages out, the charges on them would be missing.
    if (isScanned.filter(Boolean).length > MAX_IMAGE_PAGES) {
      throw new Error(`The PDF has over ${MAX_IMAGE_PAGES} scanned pages.`);
    }
    const parts: Array<TextPart | FilePart> = [];

    for (const [index, pageItems] of items.slice(0, maxPages).entries()) {
      const title = `Page ${index + 1} of ${pages.length}`;

      if (!isScanned[index]) {
        const text = joinPdfTextItems(pageItems);
        parts.push({ type: 'text', text: `${title}:\n${text}` });
        continue;
      }
      const data = await unpdf.renderPageAsImage(pdf, index + 1, {
        canvasImport: async () => require('@napi-rs/canvas'),
        width: PAGE_IMAGE_WIDTH,
      });
      parts.push({ type: 'text', text: `${title}:` });
      parts.push({ type: 'file', data, mediaType: 'image/png' });
    }
    return parts;
  } finally {
    await pdf.loadingTask.destroy();
  }
}
