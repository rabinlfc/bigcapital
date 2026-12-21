import { useFormikContext } from 'formik';
import { round } from 'lodash';
import { useMemo } from 'react';
import { useMatchingTransactionBoot } from './MatchingTransactionBoot';
import { MatchingTransactionFormValues } from './types';

export const transformToReq = (
  values: MatchingTransactionFormValues,
  uncategorizedTransactions: Array<number>,
) => {
  const matchedTransactions = Object.entries(values.matched)
    .filter(([key, value]) => value)
    .map(([key]) => {
      const [referenceType, referenceId] = key.split('-');

      return { referenceType, referenceId: parseInt(referenceId, 10) };
    });
  return { matchedTransactions, uncategorizedTransactions };
};

const DOCUMENT_NO_LABELS: Record<string, string> = {
  Bill: 'Bill No',
  SaleInvoice: 'Invoice No',
};

/**
 * Retrieves the labeled bill or invoice number of the match. Other transaction
 * types and documents without a number have none.
 */
export const getMatchDocumentNo = (match: {
  referenceType: string;
  transactionNo?: string | null;
}): string | undefined => {
  const label = DOCUMENT_NO_LABELS[match.referenceType];

  return label && match.transactionNo
    ? `${label}: ${match.transactionNo}`
    : undefined;
};

interface MatchAmount {
  amount: number | string;
  transactionNormal: string;
}

/**
 * Retrieves the match amount signed the same way as the bank transaction
 * amount (deposits are positive and withdrawals are negative).
 */
const getSignedMatchAmount = (match: MatchAmount) =>
  (match.transactionNormal === 'debit' ? 1 : -1) *
  parseFloat(String(match.amount));

/**
 * Retrieves the single match that equals the bank transaction amount and has
 * the nearest date to it. The server sorts the equal amount matches by the
 * nearest date, so the first equal one is the nearest.
 */
export const findNearestAmountMatch = <T extends MatchAmount>(
  matches: Array<T>,
  totalPending: number,
): T | undefined =>
  matches.find(
    (match) => round(getSignedMatchAmount(match) - totalPending, 2) === 0,
  );

export const useNearestAmountMatch = () => {
  const { matches, totalPending } = useMatchingTransactionBoot();

  return findNearestAmountMatch(matches, totalPending);
};

export const useGetPendingAmountMatched = () => {
  const { values } = useFormikContext<MatchingTransactionFormValues>();
  const { perfectMatches, possibleMatches, totalPending } =
    useMatchingTransactionBoot();

  return useMemo(() => {
    const matchedItems = [...perfectMatches, ...possibleMatches].filter(
      (match) => {
        const key = `${match.referenceType}-${match.referenceId}`;
        return values.matched[key];
      },
    );
    const totalMatchedAmount = matchedItems.reduce(
      (total, item) => total + getSignedMatchAmount(item),
      0,
    );
    const pendingAmount = totalPending - totalMatchedAmount;

    return round(pendingAmount, 2);
  }, [totalPending, perfectMatches, possibleMatches, values]);
};

export const useAtleastOneMatchedSelected = () => {
  const { values } = useFormikContext<MatchingTransactionFormValues>();

  return useMemo(() => {
    const matchedCount = Object.values(values.matched).filter(Boolean).length;
    return matchedCount > 0;
  }, [values]);
};

export const useIsShowReconcileTransactionLink = () => {
  const pendingAmount = useGetPendingAmountMatched();
  const atleastOneSelected = useAtleastOneMatchedSelected();

  return atleastOneSelected && pendingAmount !== 0;
};
