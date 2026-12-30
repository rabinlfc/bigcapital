import { useMemo } from 'react';
import styled from 'styled-components';
import { useAccountTransactionsContext } from './AccountTransactionsProvider';
import { ContentTabs } from '@/components/ContentTabs/ContentTabs';

const AccountContentTabs = styled(ContentTabs)`
  margin: 15px 15px 0 15px;
`;

export function AccountTransactionsFilterTabs() {
  const { filterTab, setFilterTab, bankAccountMetaSummary } =
    useAccountTransactionsContext();

  const handleChange = (value: string) => {
    setFilterTab(value);
  };

  // Detarmines whether show the uncategorized transactions tab. The open tab is
  // always shown, the bank accounts list opens it even if there is nothing left.
  const hasUncategorizedTransx = useMemo(
    () =>
      filterTab === 'uncategorized' ||
      (bankAccountMetaSummary?.totalUncategorizedTransactions ?? 0) > 0 ||
      (bankAccountMetaSummary?.totalExcludedTransactions ?? 0) > 0 ||
      (bankAccountMetaSummary?.totalPendingTransactions ?? 0) > 0,
    [bankAccountMetaSummary, filterTab],
  );

  return (
    <AccountContentTabs value={filterTab} onChange={handleChange}>
      <ContentTabs.Tab
        id={'dashboard'}
        title={'Dashboard'}
        color={'var(--color-accent)'}
        description={'Account Summary'}
      />
      {hasUncategorizedTransx && (
        <ContentTabs.Tab
          id={'uncategorized'}
          title={
            <>
              <span style={{ color: 'var(--color-danger)' }}>
                {bankAccountMetaSummary?.totalUncategorizedTransactions ?? 0}
              </span>{' '}
              Uncategorized Transactions
            </>
          }
          description={'For Bank Statement'}
          color={'var(--color-orange-400)'}
        />
      )}
      <ContentTabs.Tab
        id="all"
        title={'All Transactions'}
        description={'In SimrikBooks'}
        color={'var(--color-green-400)'}
      />
    </AccountContentTabs>
  );
}
