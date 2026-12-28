import { execFile } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { promisify } from 'node:util';
import { AttachmentTextReader } from './AttachmentTextReader';
import { findDocumentTotal } from './findDocumentTotal';

/** Builds a one-page PDF that draws the amount before its label. */
function pdf(): Buffer {
  const text =
    'BT /F1 12 Tf 400 100 Td (525.38) Tj ET BT /F1 12 Tf 50 100 Td (Invoice Total) Tj ET';
  return Buffer.from(
    [
      '%PDF-1.4',
      '1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj',
      '2 0 obj<</Type/Pages/Kids[3 0 R]/Count 1>>endobj',
      '3 0 obj<</Type/Page/Parent 2 0 R/MediaBox[0 0 612 792]/Contents 4 0 R' +
        '/Resources<</Font<</F1 5 0 R>>>>>>endobj',
      `4 0 obj<</Length ${text.length}>>stream\n${text}\nendstream endobj`,
      '5 0 obj<</Type/Font/Subtype/Type1/BaseFont/Helvetica>>endobj',
      'trailer<</Root 1 0 R>>',
    ].join('\n'),
  );
}

/**
 * Reads a PDF in its own process, because Jest can't load the worker of the PDF library.
 */
async function readPdf(file: Buffer) {
  const script = `
    const { AttachmentTextReader } = require('./AttachmentTextReader');
    new AttachmentTextReader()
      .readPdf(Buffer.from(process.argv[1], 'base64'))
      .then((rows) => ({ rows }), ({ name }) => ({ error: name }))
      .then((result) => console.log(JSON.stringify(result)));
  `;
  const { stdout } = await promisify(execFile)(
    process.execPath,
    [
      '-r',
      'ts-node/register/transpile-only',
      '-e',
      script,
      file.toString('base64'),
    ],
    { cwd: __dirname },
  );
  return JSON.parse(stdout);
}

describe('AttachmentTextReader', () => {
  const reader = new AttachmentTextReader();

  it('reads the text of a PDF in the order it is printed', async () => {
    const { rows } = await readPdf(pdf());
    expect(rows.map((row) => row.map(({ text }) => text))).toEqual([
      ['Invoice Total', '525.38'],
    ]);
  }, 30000);

  it('rejects a damaged PDF', async () => {
    await expect(readPdf(Buffer.from('%PDF-1.4 damaged'))).resolves.toEqual({
      error: 'InvalidPDFException',
    });
  }, 30000);

  it('recognizes a total inside a ruled box of a scanned image', async () => {
    const scan = readFileSync(join(__dirname, '__fixtures__/boxed-total.png'));
    expect(findDocumentTotal(await reader.scanImage(scan))).toEqual({
      amount: 525.38,
      label: 'Invoice Total',
    });
  }, 30000);

  it('rejects a damaged image without stopping the server', async () => {
    await expect(
      reader.scanImage(Buffer.from('not an image')),
    ).rejects.toThrow();
  });
});
