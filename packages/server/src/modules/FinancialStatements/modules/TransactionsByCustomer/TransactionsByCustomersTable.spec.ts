import { TransactionsByCustomersTable } from './TransactionsByCustomersTable';

const amount = (value: number) => ({
  amount: value,
  formattedAmount: `$${value.toFixed(2)}`,
  currencyCode: 'USD',
});

const i18n = { t: (key: string) => key } as any;

const customer = (name: string, credit: number, debit: number) => ({
  customerName: name,
  openingBalance: amount(0),
  closingBalance: amount(debit - credit),
  totalCredit: amount(credit),
  totalDebit: amount(debit),
  transactions: [
    {
      date: '2026-03-01',
      accountName: 'Accounts Receivable',
      transactionType: 'Invoice',
      transactionNumber: 'INV-1',
      referenceType: 'SaleInvoice',
      referenceId: 1,
      credit: amount(credit),
      debit: amount(debit),
      runningBalance: amount(debit - credit),
      currencyCode: 'USD',
      createdAt: '2026-03-01',
    },
  ],
});

const cellValues = (row) => row.cells.map((cell) => cell.value);

describe('TransactionsByCustomersTable', () => {
  it('shows each customer credit and debit totals on the customer row', () => {
    const table = new TransactionsByCustomersTable(
      [customer('Acme', 40, 100)],
      { credit: amount(40), debit: amount(100) },
      i18n,
      'YYYY-MM-DD',
    );
    const [customerRow] = table.tableRows();

    expect(cellValues(customerRow)).toEqual([
      'Acme',
      '',
      '',
      '',
      '$40.00',
      '$100.00',
      '$60.00',
    ]);
  });

  it('appends a total row with the credit and debit of all customers', () => {
    const table = new TransactionsByCustomersTable(
      [customer('Acme', 40, 100), customer('Globex', 10, 25)],
      { credit: amount(50), debit: amount(125) },
      i18n,
      'YYYY-MM-DD',
    );
    const rows = table.tableRows();
    const totalRow = rows[rows.length - 1];

    expect(rows).toHaveLength(3);
    expect(totalRow.rowTypes).toEqual(['TOTAL']);
    expect(cellValues(totalRow)).toEqual([
      'transactions_by_contact.total',
      '',
      '',
      '',
      '$50.00',
      '$125.00',
      '',
    ]);
  });

  it('adds no total row when there are no customers', () => {
    const table = new TransactionsByCustomersTable(
      [],
      { credit: amount(0), debit: amount(0) },
      i18n,
      'YYYY-MM-DD',
    );
    expect(table.tableRows()).toEqual([]);
  });
});
