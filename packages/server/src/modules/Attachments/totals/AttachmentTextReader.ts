import { Injectable, Logger } from '@nestjs/common';
import { Semaphore } from 'async-mutex';
import { dirname, join } from 'node:path';
import { PDFParse } from 'pdf-parse';
import * as sharp from 'sharp';
import { createWorker, OEM, PSM } from 'tesseract.js';
import { buildTextRows, type PositionedText, type TextRow } from './textRows';

const MAX_TEXT_PAGES = 50;
/** Totals are on the first pages or the last ones, and each page takes seconds to recognize. */
const MAX_SCANNED_PAGES = 4;
/** Page width that gives small print enough pixels to be recognized. */
const SCAN_WIDTH = 2000;
/** Fits long receipts, and keeps odd page sizes from filling the memory. */
const MAX_SCAN_HEIGHT = 10000;
/** The resolution of a letter page at that width. */
const SCAN_DPI = 240;

/**
 * The recognition model ships with the server, so documents never leave it.
 */
const LANGUAGE_PATH = join(
  dirname(require.resolve('@tesseract.js-data/eng/package.json')),
  '4.0.0_best_int',
);

@Injectable()
export class AttachmentTextReader {
  private readonly logger = new Logger(AttachmentTextReader.name);

  /** Recognition fills a CPU core, so scans wait for each other. */
  private readonly scans = new Semaphore(1);

  /**
   * Reads the text stored in a PDF, without recognizing scanned pages.
   */
  async readPdf(file: Buffer): Promise<TextRow[]> {
    const parser = new PDFParse({ data: new Uint8Array(file) });
    try {
      // The public methods return the text without its position on the page.
      const document = await parser['load']();
      const rows: TextRow[] = [];

      for (const number of edgePages(document.numPages, MAX_TEXT_PAGES)) {
        const page = await document.getPage(number);
        const [, , , top] = page.view;
        const { items } = await page.getTextContent();
        rows.push(
          ...buildTextRows(
            items.map(
              /** Flip the vertical axis, which starts at the bottom of a PDF page. */
              ({ str, transform, width, height }): PositionedText => ({
                text: str ?? '',
                x: transform?.[4] ?? 0,
                y: top - (transform?.[5] ?? 0) - (height ?? 0),
                width: width ?? 0,
                height: height ?? 0,
              }),
            ),
          ),
        );
        page.cleanup();
      }
      return rows;
    } finally {
      await parser.destroy();
    }
  }

  /**
   * Recognizes the text of a scanned PDF from images of its first and last pages.
   */
  async scanPdf(file: Buffer): Promise<TextRow[]> {
    const parser = new PDFParse({ data: new Uint8Array(file) });
    try {
      const document = await parser['load']();
      const images: Buffer[] = [];

      for (const number of edgePages(document.numPages, MAX_SCANNED_PAGES)) {
        const page = await document.getPage(number);
        const { width, height } = page.getViewport({ scale: 1 });
        const screenshot = await parser.getScreenshot({
          partial: [number],
          scale: Math.min(SCAN_WIDTH / width, MAX_SCAN_HEIGHT / height),
          imageBuffer: true,
          imageDataUrl: false,
        });
        images.push(...screenshot.pages.map(({ data }) => Buffer.from(data)));
      }
      return await this.recognize(images);
    } finally {
      await parser.destroy();
    }
  }

  /**
   * Recognizes the text of a photo or a scanned image.
   */
  async scanImage(file: Buffer): Promise<TextRow[]> {
    const image = await sharp(file)
      // Phones store the orientation of a photo next to its pixels.
      .rotate()
      .flatten({ background: '#fff' })
      .resize(SCAN_WIDTH, MAX_SCAN_HEIGHT, { fit: 'inside' })
      .grayscale()
      .normalize()
      .png()
      .toBuffer();
    return this.recognize([image]);
  }

  /**
   * Runs the images through one recognition worker and always stops it.
   */
  private recognize(images: Buffer[]): Promise<TextRow[]> {
    return this.scans.runExclusive(async () => {
      const worker = await createWorker('eng', OEM.LSTM_ONLY, {
        langPath: LANGUAGE_PATH,
        // The default writes the model to the working directory.
        cacheMethod: 'none',
        // Without a handler, a failed job throws outside of its promise and stops the server.
        errorHandler: (error) => this.logger.warn(`Scan failed: ${error}`),
      });
      try {
        await worker.setParameters({
          // The other modes skip text inside ruled boxes, where many totals are.
          tessedit_pageseg_mode: PSM.SPARSE_TEXT,
          user_defined_dpi: String(SCAN_DPI),
        });
        const rows: TextRow[] = [];
        for (const image of images) {
          const { data } = await worker.recognize(
            image,
            { rotateAuto: true },
            { blocks: true, text: false },
          );
          const words = (data.blocks ?? []).flatMap((block) =>
            block.paragraphs.flatMap((paragraph) =>
              paragraph.lines.flatMap((line) => line.words),
            ),
          );
          rows.push(
            ...buildTextRows(
              words.map(
                /** Convert the corners of a word to its position and size. */
                ({ text, bbox }): PositionedText => ({
                  text,
                  x: bbox.x0,
                  y: bbox.y0,
                  width: bbox.x1 - bbox.x0,
                  height: bbox.y1 - bbox.y0,
                }),
              ),
            ),
          );
        }
        return rows;
      } finally {
        await worker.terminate();
      }
    });
  }
}

/**
 * Lists the pages to read, leaving out the middle of a long document.
 */
function edgePages(total: number, limit: number): number[] {
  const pages = Array.from({ length: total }, (_, index) => index + 1);
  if (total <= limit) return pages;
  return [...pages.slice(0, limit / 2), ...pages.slice(-limit / 2)];
}
