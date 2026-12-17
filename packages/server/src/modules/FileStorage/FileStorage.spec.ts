import { contentDisposition, isInlineContentType } from './FileStorage';

describe('FileStorage helpers', () => {
  it('allows only PDFs and raster images inline', () => {
    expect(isInlineContentType('application/pdf')).toBe(true);
    expect(isInlineContentType('image/PNG')).toBe(true);
    expect(isInlineContentType('image/jpeg; charset=binary')).toBe(true);

    for (const type of [
      'image/svg+xml',
      'text/html',
      'application/xml',
      '',
      undefined,
      null,
    ]) {
      expect(isInlineContentType(type)).toBe(false);
    }
  });

  it('builds the content disposition with a safe and a UTF-8 filename', () => {
    expect(contentDisposition('inline')).toBe('inline');
    expect(contentDisposition('attachment', 'bill.pdf')).toBe(
      `attachment; filename="bill.pdf"; filename*=UTF-8''bill.pdf`,
    );
    expect(contentDisposition('inline', 'Réçu "1".pdf')).toBe(
      `inline; filename="R__u _1_.pdf"; filename*=UTF-8''R%C3%A9%C3%A7u%20%221%22.pdf`,
    );
  });
});
