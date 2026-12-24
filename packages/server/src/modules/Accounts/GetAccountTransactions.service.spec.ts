import { AccountTransactionTransformer } from './AccountTransaction.transformer';
import { GetAccountTransactionsService } from './GetAccountTransactions.service';

/** A query builder that resolves to the given result whatever is chained. */
const queryOf = (result: unknown) => {
  const builder: any = new Proxy(
    {},
    {
      get: (_target, name) =>
        name === 'then'
          ? (resolve: (value: unknown) => void) => resolve(result)
          : () => builder,
    },
  );
  return builder;
};

const getContactsNames = async (entries: any[], related: any[]) => {
  const query = jest
    .fn()
    .mockReturnValueOnce(queryOf(entries))
    .mockReturnValueOnce(queryOf(related));
  const service = new GetAccountTransactionsService(
    {
      transform: async (
        list: any[],
        transformer: AccountTransactionTransformer,
        options: any,
      ) => {
        transformer.setOptions(options);
        return list.map((entry) => transformer.contactName(entry));
      },
    } as any,
    (() => ({ query })) as any,
    (() => ({ query: () => queryOf({}) })) as any,
  );
  return {
    names: await service.getAccountsTransactions({ accountId: 1 } as any),
    query,
  };
};

const bill = { referenceType: 'Bill', referenceId: 1 };
const journal = { referenceType: 'Journal', referenceId: 1 };
const contact = (contactId: number, displayName: string) => ({
  contactId,
  contact: { displayName },
});

describe('GetAccountTransactionsService', () => {
  it('takes the missing contact from the same transaction', async () => {
    const { names } = await getContactsNames(
      [{ ...bill }, { ...journal }, { ...bill, referenceId: 2 }],
      [
        { ...bill, ...contact(5, 'Amazon') },
        { ...journal, ...contact(5, 'Amazon') },
        { ...journal, ...contact(6, 'Vyne Dental') },
      ],
    );
    // The journal has two contacts, the second bill has none.
    expect(names).toEqual(['Amazon', null, null]);
  });

  it('uses the contact of the entry without another query', async () => {
    const { names, query } = await getContactsNames(
      [{ ...bill, ...contact(5, 'Amazon') }],
      [],
    );
    expect(names).toEqual(['Amazon']);
    expect(query).toHaveBeenCalledTimes(1);
  });
});
