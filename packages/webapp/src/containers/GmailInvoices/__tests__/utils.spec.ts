import {
  buildSearchQuery,
  decodeBase64Url,
  getMessageAttachments,
  getSenderAddress,
  getSenderName,
  isSenderBlocked,
  parseBlockedSender,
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
      senderAddress: 'a@acme.com',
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
      blockedSenders: ['spam.com'],
      attachments: [
        attachment('new'),
        attachment('unchecked', { verdict: 'unchecked', date: 5 }),
        attachment('earlier', { batch: 1 }),
        attachment('saved', { decision: 'saved' }),
        attachment('discarded', { decision: 'discarded' }),
        attachment('letter', { verdict: 'not_invoice' }),
        attachment('blocked', { senderAddress: 'a@spam.com' }),
        attachment('blocked discarded', {
          senderAddress: 'a@spam.com',
          decision: 'discarded',
        }),
        attachment('blocked saved', {
          senderAddress: 'a@spam.com',
          decision: 'saved',
        }),
      ],
    });
    expect(board.map(({ key }) => key)).toEqual(['unchecked', 'new']);
    expect(fetched.map(({ key }) => key)).toEqual([
      'earlier',
      'saved',
      'discarded',
      'letter',
      'blocked saved',
    ]);
  });

  it('reads the address of the sender', () => {
    const message = (value: string): GmailMessage => ({
      id: 'm1',
      internalDate: '1000',
      payload: { headers: [{ name: 'From', value }] },
    });
    expect(getSenderAddress(message('"A <x@y.z>" <Billing@Acme.com>'))).toBe(
      'billing@acme.com',
    );
    expect(getSenderAddress(message('billing@acme.com'))).toBe(
      'billing@acme.com',
    );
  });

  it('accepts only an address or a domain to block', () => {
    expect(parseBlockedSender(' News@Acme.com ')).toBe('news@acme.com');
    expect(parseBlockedSender('Acme <news@acme.com>')).toBe('news@acme.com');
    expect(parseBlockedSender('@acme.com')).toBe('acme.com');
    expect(parseBlockedSender('acme.com')).toBe('acme.com');

    for (const value of ['', 'acme', 'a@b', 'a@acme.com, b@acme.com', '.com']) {
      expect(parseBlockedSender(value)).toBeNull();
    }
  });

  it('blocks the exact address, or the domain with its subdomains', () => {
    expect(isSenderBlocked('a@acme.com', ['a@acme.com'])).toBe(true);
    expect(isSenderBlocked('b@acme.com', ['a@acme.com'])).toBe(false);
    expect(isSenderBlocked('b@acme.com', ['acme.com'])).toBe(true);
    expect(isSenderBlocked('b@mail.acme.com', ['acme.com'])).toBe(true);
    expect(isSenderBlocked('b@notacme.com', ['acme.com'])).toBe(false);
    expect(isSenderBlocked(undefined, ['acme.com'])).toBe(false);
  });
});
