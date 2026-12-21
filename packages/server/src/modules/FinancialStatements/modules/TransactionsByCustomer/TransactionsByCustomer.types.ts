import { IFinancialSheetCommonMeta } from '../../types/Report.types';
import { IFinancialTable } from '../../types/Table.types';
import {
  ITransactionsByContactsAmount,
  ITransactionsByContactsTransaction,
  ITransactionsByContactsFilter,
} from '../TransactionsByContact/TransactionsByContact.types';

export type ITransactionsByCustomersAmount = ITransactionsByContactsAmount;

export type ITransactionsByCustomersTransaction =
  ITransactionsByContactsTransaction;

export interface ITransactionsByCustomersCustomer {
  customerName: string;
  openingBalance: ITransactionsByCustomersAmount;
  closingBalance: ITransactionsByCustomersAmount;
  totalCredit: ITransactionsByCustomersAmount;
  totalDebit: ITransactionsByCustomersAmount;
  transactions: ITransactionsByCustomersTransaction[];
}

/** Credit and debit totals of all the customers in the report. */
export interface ITransactionsByCustomersTotal {
  credit: ITransactionsByCustomersAmount;
  debit: ITransactionsByCustomersAmount;
}

export interface ITransactionsByCustomersFilter
  extends ITransactionsByContactsFilter {
  customersIds: number[];
}

export type ITransactionsByCustomersData = ITransactionsByCustomersCustomer[];

export interface ITransactionsByCustomersStatement {
  data: ITransactionsByCustomersData;
  total: ITransactionsByCustomersTotal;
  query: ITransactionsByCustomersFilter;
  meta: ITransactionsByCustomersMeta;
}

export interface ITransactionsByCustomersTable extends IFinancialTable {
  query: ITransactionsByCustomersFilter;
  meta: ITransactionsByCustomersMeta;
}

export interface ITransactionsByCustomersService {
  transactionsByCustomers(
    tenantId: number,
    filter: ITransactionsByCustomersFilter,
  ): Promise<ITransactionsByCustomersStatement>;
}
export interface ITransactionsByCustomersMeta
  extends IFinancialSheetCommonMeta {
  formattedFromDate: string;
  formattedToDate: string;
  formattedDateRange: string;
}
