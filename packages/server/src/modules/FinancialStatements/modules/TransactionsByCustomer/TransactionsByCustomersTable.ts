import { I18nService } from 'nestjs-i18n';
import { constant, flow } from 'fp-ts/function';
import { when } from '@/common/fp';
import {
  ITransactionsByCustomersCustomer,
  ITransactionsByCustomersTotal,
} from './TransactionsByCustomer.types';
import { ITableRow, ITableColumn } from '../../types/Table.types';
import { TransactionsByContactsTableRows } from '../TransactionsByContact/TransactionsByContactTableRows';
import { tableRowMapper } from '../../utils/Table.utils';

enum ROW_TYPE {
  OPENING_BALANCE = 'OPENING_BALANCE',
  CLOSING_BALANCE = 'CLOSING_BALANCE',
  TRANSACTION = 'TRANSACTION',
  CUSTOMER = 'CUSTOMER',
  TOTAL = 'TOTAL',
}

export class TransactionsByCustomersTable extends TransactionsByContactsTableRows {
  private customersTransactions: ITransactionsByCustomersCustomer[];
  private total: ITransactionsByCustomersTotal;

  /**
   * Constructor method.
   * @param {ITransactionsByCustomersCustomer[]} customersTransactions - Customers transactions.
   * @param {ITransactionsByCustomersTotal} total - Credit and debit totals of all customers.
   */
  constructor(
    customersTransactions: ITransactionsByCustomersCustomer[],
    total: ITransactionsByCustomersTotal,
    i18n: I18nService,
    dateFormat: string,
  ) {
    super();
    this.customersTransactions = customersTransactions;
    this.total = total;
    this.i18n = i18n;
    this.dateFormat = dateFormat;
  }

  /**
   * Retrieve the table row of customer details.
   * @param {ITransactionsByCustomersCustomer} customer -
   * @returns {ITableRow[]}
   */
  private customerDetails = (
    customer: ITransactionsByCustomersCustomer,
  ): ITableRow => {
    const columns = [
      { key: 'customerName', accessor: 'customerName' },
      ...Array(3).fill({ key: 'empty', value: '' }),
      { key: 'totalCredit', accessor: 'totalCredit.formattedAmount' },
      { key: 'totalDebit', accessor: 'totalDebit.formattedAmount' },
      {
        key: 'closingBalanceValue',
        accessor: 'closingBalance.formattedAmount',
      },
    ];

    return {
      ...tableRowMapper(customer, columns, { rowTypes: [ROW_TYPE.CUSTOMER] }),
      children: flow(
        when(
          constant(customer.transactions.length > 0),
          (rows: ITableRow[]) => [
            this.contactOpeningBalance(customer),
            ...this.contactTransactions(customer),
            ...rows,
          ],
        ),
        (rows: ITableRow[]) => [...rows, this.contactClosingBalance(customer)],
      )([]),
    };
  };

  /**
   * Retrieve the table rows of the customer section.
   * @param {ITransactionsByCustomersCustomer} customer - Customer object.
   * @returns {ITableRow[]} - Table rows.
   */
  private customerRowsMapper = (
    customer: ITransactionsByCustomersCustomer,
  ): ITableRow => {
    return this.customerDetails(customer);
  };

  /**
   * Retrieve the table rows of transactions by customers report.
   * @param {ITransactionsByCustomersCustomer[]} customers - Customer objects.
   * @returns {ITableRow[]} - Table rows.
   */
  public tableRows = (): ITableRow[] => {
    const customersRows = this.customersTransactions.map(
      this.customerRowsMapper,
    );
    return customersRows.length > 0
      ? [...customersRows, this.totalRow()]
      : customersRows;
  };

  /**
   * Retrieves the table row of the credit and debit totals of all customers.
   * @returns {ITableRow}
   */
  private totalRow = (): ITableRow => {
    const columns = [
      {
        key: 'totalLabel',
        value: this.i18n.t('transactions_by_contact.total') as string,
      },
      ...Array(3).fill({ key: 'empty', value: '' }),
      { key: 'credit', accessor: 'credit.formattedAmount' },
      { key: 'debit', accessor: 'debit.formattedAmount' },
      { key: 'empty', value: '' },
    ];
    return tableRowMapper(this.total, columns, {
      rowTypes: [ROW_TYPE.TOTAL],
    });
  };

  /**
   * Retrieve the table columns of transactions by customers report.
   * @returns {ITableColumn[]}
   */
  public tableColumns = (): ITableColumn[] => {
    return [
      {
        key: 'customer_name',
        label: this.i18n.t('transactions_by_contact.customer_name'),
      },
      {
        key: 'account_name',
        label: this.i18n.t('transactions_by_contact.account_name'),
      },
      {
        key: 'ref_type',
        label: this.i18n.t('transactions_by_contact.reference_type'),
      },
      {
        key: 'transaction_type',
        label: this.i18n.t('transactions_by_contact.transaction_type'),
      },
      { key: 'credit', label: this.i18n.t('transactions_by_contact.credit') },
      { key: 'debit', label: this.i18n.t('transactions_by_contact.debit') },
      {
        key: 'running_balance',
        label: this.i18n.t('transactions_by_contact.running_balance'),
      },
    ];
  };
}
