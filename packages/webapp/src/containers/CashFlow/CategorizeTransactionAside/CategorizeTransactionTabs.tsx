import { Spinner, Tab, Tabs } from '@blueprintjs/core';
import { isEmpty } from 'lodash';
import React from 'react';
import { CategorizeTransactionContent } from '../CategorizeTransaction/drawers/CategorizeTransactionDrawer/CategorizeTransactionContent';
import { useCategorizeTransactionTabsBoot } from './CategorizeTransactionTabsBoot';
import styles from './CategorizeTransactionTabs.module.scss';
import { MatchingBankTransaction } from './MatchingTransaction';
import { useGetBankTransactionsMatches } from '@/hooks/query/banking';

export function CategorizeTransactionTabs() {
  const { uncategorizedTransactionIds } = useCategorizeTransactionTabsBoot();

  // Shares the same query cache with `MatchingTransactionBoot`, so the
  // matches are fetched only once.
  const { data: matchingTransactions, isLoading } =
    useGetBankTransactionsMatches(uncategorizedTransactionIds);

  // Wait for the matches to decide the default tab, since
  // `defaultSelectedTabId` is only read on mount.
  if (isLoading) {
    return <Spinner size={40} />;
  }
  const hasMatches =
    !isEmpty(matchingTransactions?.perfectMatches) ||
    !isEmpty(matchingTransactions?.possibleMatches);

  const defaultSelectedTabId = hasMatches ? 'matching' : 'categorize';

  return (
    <Tabs
      large
      renderActiveTabPanelOnly
      defaultSelectedTabId={defaultSelectedTabId}
      className={styles.tabs}
    >
      <Tab
        id="categorize"
        title="Categorize Transaction"
        panel={<CategorizeTransactionContent />}
      />
      <Tab
        id="matching"
        title="Matching Transaction"
        panel={<MatchingBankTransaction />}
      />
    </Tabs>
  );
}
