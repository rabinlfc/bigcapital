import {
  buildSearchQuery,
  decodeBase64Url,
  getMessageAttachments,
  getSenderName,
  splitAttachments,
} from '../utils';
import type { FetchedAttachment, GmailMessage } from '../utils';

describe('gmail invoices utils', () => {
  it('searches from the start of the selected day', () => {
    const since = new Date(2026, 11, 1).getTime() / 1000;

    expect(buildSearchQuery('2026-12-01')).toBe(
      `has:attachment after:${since - 1} {filename:pdf filename:png filename:jpg filename:jpeg}`,
    );
  });

  it('decodes the URL safe Base64', () => {
    expect([...decodeBase64Url('-_8')]).toEqual([251, 255]);
  });

  it('reads the name of the sender', () => {
    expect(getSenderName('"Acme, Inc." <billing@acme.com>')).toBe('Acme, Inc.');
    expect(getSenderName('Acme <billing@acme.com>')).toBe('Acme');
    expect(getSenderName('<billing@acme.com>')).toBe('billing@acme.com');
    expect(getSenderName('billing@acme.com')).toBe('billing@acme.com');
  });

  it('finds the nested files, without the icons and other types', () => {
    const file = (partId: string, filename: string, size: number) => ({
      partId,
      filename,
      mimeType: 'application/octet-stream',
      body: { size, attachmentId: partId },
    });
    const message: GmailMessage = {
      id: 'm1',
      internalDate: '1000',
      payload: {
        partId: '',
        filename: '',
        headers: [
          { name: 'subject', value: 'Invoice 5' },
          { name: 'From', value: 'Acme <a@acme.com>' },
        ],
        parts: [
          { partId: '0', parts: [file('0.1', 'logo.png', 900)] },
          file('1', 'Invoice.PDF', 900),
          file('2', 'terms.docx', 90000),
          file('3', 'scan.jpg', 90000),
        ],
      },
    };
    const attachments = getMessageAttachments(message, 'me@x.com');

    expect(attachments.map(({ key }) => key)).toEqual([
      'me@x.com:m1:1',
      'me@x.com:m1:3',
    ]);
    expect(attachments[0]).toMatchObject({
      mimeType: 'application/pdf',
      subject: 'Invoice 5',
      sender: 'Acme',
      date: 1000,
    });
  });

  it('keeps only the undecided invoices of the last fetch on the board', () => {
    const attachment = (key: string, values: Partial<FetchedAttachment> = {}) =>
      ({
        key,
        batch: 2,
        date: 1,
        verdict: 'invoice',
        decision: null,
        ...values,
      }) as FetchedAttachment;

    const { board, fetched } = splitAttachments({
      batch: 2,
      attachments: [
        attachment('new'),
        attachment('unchecked', { verdict: 'unchecked', date: 5 }),
        attachment('earlier', { batch: 1 }),
        attachment('saved', { decision: 'saved' }),
        attachment('discarded', { decision: 'discarded' }),
        attachment('letter', { verdict: 'not_invoice' }),
      ],
    });
    expect(board.map(({ key }) => key)).toEqual(['unchecked', 'new']);
    expect(fetched.map(({ key }) => key)).toEqual([
      'earlier',
      'saved',
      'discarded',
      'letter',
    ]);
  });
});
