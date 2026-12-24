/** Income account the deposits are recorded to. */
export const DEPOSIT_ACCOUNT_CODE = '4000';

export interface DepositChannel {
  key: string;
  label: string;
  /** Display name of the customer the invoices are created for. */
  customerName: string;
  invoicePrefix: string;
  /** Invoice line description, followed by the deposit reference. */
  description: string;
  /**
   * Fee deducted from the entered amounts before invoicing, in hundredths of a
   * percent, e.g. 259 is 2.59%.
   */
  feeBasisPoints?: number;
}

/** Mirrors how the daily deposits are already invoiced in the books. */
export const DEPOSIT_CHANNELS: DepositChannel[] = [
  {
    key: 'cash_check',
    label: 'dental_day_sheet.cash_check',
    customerName: 'Cash and Check Deposit',
    invoicePrefix: 'CSHCHK-',
    description: 'DEPOSIT',
  },
  {
    key: 'carecredit',
    label: 'dental_day_sheet.carecredit',
    customerName: 'CareCredit',
    invoicePrefix: 'CARECRDT-',
    description: 'SYNCHRONY BANK MTOT DEP',
  },
  {
    key: 'vyne_dental',
    label: 'dental_day_sheet.vyne_dental',
    customerName: 'Vyne Dental',
    invoicePrefix: 'VYNE-',
    description: 'Vyne Dental',
    feeBasisPoints: 259,
  },
  {
    key: 'rectangle_health',
    label: 'dental_day_sheet.rectangle_health',
    customerName: 'Rectangle Health',
    invoicePrefix: 'INV-',
    description: 'HUNT MERCH SVCS DEPOSIT',
  },
  {
    key: 'delta_dental',
    label: 'dental_day_sheet.delta_dental',
    customerName: 'Delta Dental',
    invoicePrefix: 'DD-',
    description: 'DELTA DENTAL MI HCCLAIMPMT',
  },
];
