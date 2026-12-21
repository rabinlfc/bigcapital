import { getAccountFeedLink } from './_utils';

describe('getAccountFeedLink', () => {
  const categorized = [{ id: 1, accountId: 10 }];
  const matched = [{ uncategorizedTransactionId: 2, feedAccountId: 20 }];

  it("uses each account's own feed link for the two sides of a transfer", () => {
    expect(getAccountFeedLink(10, categorized, matched)).toEqual({
      status: 'categorized',
      uncategorizedTransactionId: 1,
    });
    expect(getAccountFeedLink(20, categorized, matched)).toEqual({
      status: 'matched',
      uncategorizedTransactionId: 2,
    });
  });

  it('falls back to the link of the other account', () => {
    expect(getAccountFeedLink(20, categorized)).toEqual({
      status: 'categorized',
      uncategorizedTransactionId: 1,
    });
  });

  it('is manual without any link', () => {
    expect(getAccountFeedLink(10)).toEqual({
      status: 'manual',
      uncategorizedTransactionId: null,
    });
  });
});
