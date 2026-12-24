import { ExtractedDocument } from './DocumentExtraction.types';
import {
  matchContact,
  normalizeDates,
  normalizeLines,
  predictAccountId,
} from './utils';

describe('matchContact', () => {
  const contacts = [
    { id: 1, displayName: 'Acme Dental Supplies, Inc.', email: 'ar@acme.com' },
    { id: 2, displayName: 'Jane', companyName: 'Café Río LLC' },
    { id: 3, displayName: 'Northern Labs' },
    { id: 4, displayName: 'Northern Power' },
  ];
  const match = (contactName: string | null, contactEmail: string = null) =>
    matchContact({ contactName, contactEmail }, contacts)?.id ?? null;

  it('ignores the case, accents, punctuation and company suffixes', () => {
    expect(match('ACME DENTAL SUPPLIES')).toBe(1);
    expect(match('Cafe Rio')).toBe(2);
  });

  it('matches by the email if the name is different', () => {
    expect(match('A.D.S. Billing', 'AR@acme.com')).toBe(1);
  });

  it('matches a shortened name', () => {
    expect(match('Acme Dental')).toBe(1);
  });

  it('does not guess between several contacts or without a name', () => {
    expect(match('Northern')).toBeNull();
    expect(match('Southern Labs')).toBeNull();
    expect(match(null)).toBeNull();
  });
});

describe('predictAccountId', () => {
  const allowed = new Set([10, 20, 30]);
  const history = [
    { description: 'Crown', accountId: 10 },
    { description: 'Shipping', accountId: 20 },
    { description: 'Bridge', accountId: 10 },
    { description: 'Old', accountId: 99 },
  ];

  it('prefers the account of the same line', () => {
    expect(predictAccountId('SHIPPING', 10, history, allowed)).toBe(20);
  });

  it('accepts a suggestion the contact is already posted to', () => {
    expect(predictAccountId('Delivery', 20, history, allowed)).toBe(20);
  });

  it('falls back to the most used account of the contact', () => {
    expect(predictAccountId('Veneer', 30, history, allowed)).toBe(10);
  });

  it('recognizes a line whose wording or numbers are different', () => {
    const supplies = [
      { description: 'Nitrile gloves, box of 100', accountId: 10 },
      { description: 'Shipping', accountId: 20 },
      { description: 'Rent for 11/2026', accountId: 30 },
    ];
    const predict = (description: string) =>
      predictAccountId(description, null, supplies, allowed);

    expect(predict('Nitrile gloves medium, 200 pcs')).toBe(10);
    expect(predict('Rent for 12/2026')).toBe(30);
  });

  it('uses the similar lines of the others for a new contact only', () => {
    const others = [{ description: 'Nitrile gloves', accountId: 30 }];

    expect(predictAccountId('Nitrile gloves', 20, [], allowed, others)).toBe(
      30,
    );
    expect(predictAccountId('Crown', 20, [], allowed, others)).toBe(20);
    expect(
      predictAccountId('Nitrile gloves', null, history, allowed, others),
    ).toBe(10);
  });

  it('uses the suggestion without a history, if it is allowed', () => {
    expect(predictAccountId('Veneer', 30, [], allowed)).toBe(30);
    expect(predictAccountId('Veneer', 99, [], allowed)).toBeNull();
  });
});

describe('normalizeLines', () => {
  const normalize = (document: Partial<ExtractedDocument>) =>
    normalizeLines(
      {
        lines: [],
        summary: null,
        subtotal: null,
        total: null,
        documentNumber: null,
        ...document,
      },
      (_description, suggestedId) => suggestedId,
    );
  const line = {
    description: 'Crown',
    quantity: null,
    rate: null,
    amount: null,
    accountId: 10,
  };

  it('keeps the quantity and rate that multiply to the amount', () => {
    expect(
      normalize({ lines: [{ ...line, quantity: 2, rate: 5, amount: 10 }] }),
    ).toEqual([{ description: 'Crown', quantity: 2, rate: 5, accountId: 10 }]);
  });

  it('derives the rate from the amount', () => {
    expect(
      normalize({ lines: [{ ...line, quantity: 4, amount: 10 }] })[0],
    ).toMatchObject({ quantity: 4, rate: 2.5 });
    // The printed rate doesn't include the discount of the line.
    expect(
      normalize({ lines: [{ ...line, quantity: 2, rate: 10, amount: 18 }] })[0],
    ).toMatchObject({ quantity: 2, rate: 9 });
  });

  it('drops the lines without a positive amount', () => {
    expect(
      normalize({
        lines: [line, { ...line, amount: -5 }, { ...line, amount: 5 }],
      }),
    ).toHaveLength(1);
  });

  it('falls back to one line of the whole amount', () => {
    expect(normalize({ summary: 'Rent', subtotal: 90, total: 100 })).toEqual([
      { description: 'Rent', quantity: 1, rate: 90, accountId: null },
    ]);
    expect(normalize({})).toEqual([]);
  });
});

describe('normalizeDates', () => {
  const normalize = (
    issueDate: string,
    dueDate: string = null,
    paymentTermsDays: number = null,
  ) => normalizeDates({ issueDate, dueDate, paymentTermsDays });

  it('keeps the printed due date', () => {
    expect(normalize('2026-01-31', '2026-02-10', 30)).toEqual({
      issueDate: '2026-01-31',
      dueDate: '2026-02-10',
    });
  });

  it('predicts the due date from the terms', () => {
    expect(normalize('2026-01-31', null, 30).dueDate).toBe('2026-03-02');
    expect(normalize('2026-01-31').dueDate).toBe('2026-01-31');
  });

  it('rejects invalid dates and a due date before the issue date', () => {
    expect(normalize('01/31/2026')).toEqual({ issueDate: null, dueDate: null });
    expect(normalize('2026-01-31', '2026-01-01').dueDate).toBe('2026-01-31');
  });
});
