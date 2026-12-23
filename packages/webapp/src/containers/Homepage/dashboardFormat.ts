import { formattedAmount } from '@/utils';

export type DashboardAmountFormatter = (amount: number) => string;

export function formatDashboardAmount(
  amount: number | null | undefined,
  currencyCode = 'USD',
): string {
  return formattedAmount(amount, currencyCode);
}

export function createWholeDollarFormatter(locale: string) {
  return new Intl.NumberFormat(locale, {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format;
}
