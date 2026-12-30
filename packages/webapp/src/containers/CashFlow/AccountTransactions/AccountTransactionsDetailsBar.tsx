import {
  Popover,
  Menu,
  Position,
  Button,
  MenuItem,
  Classes,
} from '@blueprintjs/core';
import { CaretDownIcon } from '@blueprintjs/icons/next';
import moment from 'moment';
import React from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import styled from 'styled-components';
import { useAccountTransactionsContext } from './AccountTransactionsProvider';
import { SignedAmount } from './components/SignedAmount';
import type { BankingAccountsListResponse } from '@bigcapital/sdk-ts';
import { useAppShellContext } from '@/components/AppShell/AppContentShell/AppContentShellProvider';
import { NS } from '@/constants/classes';

interface AccountDetailsBarProps {
  accounts: BankingAccountsListResponse;
  accountId: number;
  accountName?: string;
  formattedAmount?: string;
  bankBalanceFormatted?: string;
  /** Null if never fetched, leave it out for the accounts without a bank feed. */
  lastFetchedAt?: string | null;
  isLoading: boolean;
  showBalances?: boolean;
  onAccountSelect: (accountId: number) => void;
}

export function AccountDetailsBar({
  accounts,
  accountId,
  accountName,
  formattedAmount,
  bankBalanceFormatted,
  lastFetchedAt,
  isLoading,
  showBalances = true,
  onAccountSelect,
}: AccountDetailsBarProps) {
  return (
    <AccountTransactionDetailsWrap>
      {isLoading ? (
        <AccountTransactionsDetailsBarSkeleton />
      ) : (
        <>
          <Popover
            content={
              <AccountSwitchMenu>
                {accounts.map((account) => (
                  <AccountSwitchMenuItem
                    key={account.id}
                    name={account.name}
                    balance={account.formattedAmount}
                    uncategorizedTransactionsCount={
                      account.uncategorizedTransactionsCount
                    }
                    onClick={() => onAccountSelect(account.id)}
                    active={account.id === accountId}
                  />
                ))}
              </AccountSwitchMenu>
            }
            position={Position.BOTTOM_LEFT}
            minimal
          >
            <AccountSwitchButtonBase
              minimal
              disabled={!accounts.length}
              rightIcon={<CaretDownIcon />}
            >
              <AccountSwitchText>
                {accountName ?? intl.get('select_account')}
              </AccountSwitchText>
            </AccountSwitchButtonBase>
          </Popover>
          {showBalances && (
            <>
              <AccountBalanceItemWrap>
                {intl.get('cash_flow_transaction.balance_in_bigcapital')}
                <AccountBalanceAmount>
                  <SignedAmount value={formattedAmount} />
                </AccountBalanceAmount>
              </AccountBalanceItemWrap>
              <AccountBalanceItemWrap>
                {intl.get('banking.reconciliation.bank_balance')}
                <AccountBalanceAmount>
                  <SignedAmount value={bankBalanceFormatted} />
                </AccountBalanceAmount>
              </AccountBalanceItemWrap>
              {lastFetchedAt !== undefined && (
                <LastFetchedAt value={lastFetchedAt} />
              )}
            </>
          )}
        </>
      )}
    </AccountTransactionDetailsWrap>
  );
}

/** Date and time of the last completed fetch of the bank feed. */
function LastFetchedAt({ value }: { value: string | null }) {
  const dateFormat = intl.get('date_formats.YYYY MMM DD');

  return (
    <AccountBalanceItemWrap
      data-testId="last-bank-fetch"
      title={value ? moment(value).fromNow() : undefined}
    >
      {intl.get('banking.last_fetched_at')}
      <AccountBalanceAmount>
        {value
          ? moment(value).format(`${dateFormat}, LT`)
          : intl.get('banking.never_fetched')}
      </AccountBalanceAmount>
    </AccountBalanceItemWrap>
  );
}

function AccountTransactionsDetailsBarSkeleton() {
  return (
    <React.Fragment>
      <DetailsBarSkeletonBase className={Classes.SKELETON}>
        X
      </DetailsBarSkeletonBase>
      <DetailsBarSkeletonBase className={Classes.SKELETON}>
        X
      </DetailsBarSkeletonBase>
    </React.Fragment>
  );
}

export function AccountTransactionsDetailsBar() {
  const { push } = useHistory();
  const { hideAside } = useAppShellContext();
  const {
    cashflowAccounts,
    accountId,
    currentAccount,
    isCurrentAccountLoading,
  } = useAccountTransactionsContext();

  return (
    <AccountDetailsBar
      accounts={cashflowAccounts}
      accountId={accountId}
      accountName={currentAccount?.name}
      formattedAmount={currentAccount?.formattedAmount}
      bankBalanceFormatted={currentAccount?.bankBalanceFormatted}
      lastFetchedAt={
        // Kept after disconnecting the bank, as it tells how old the feed is.
        currentAccount?.plaidAccountId || currentAccount?.lastFeedsUpdatedAt
          ? currentAccount.lastFeedsUpdatedAt
          : undefined
      }
      isLoading={isCurrentAccountLoading}
      showBalances={hideAside}
      onAccountSelect={(id) => push(`/bank-accounts/${id}/transactions`)}
    />
  );
}

interface AccountSwitchMenuItemProps {
  name: string;
  balance?: string;
  uncategorizedTransactionsCount?: number;
  active?: boolean;
  onClick?: () => void;
}

function AccountSwitchMenuItem({
  name,
  balance,
  uncategorizedTransactionsCount,
  active,
  onClick,
}: AccountSwitchMenuItemProps) {
  return (
    <MenuItem
      labelElement={balance ? <SignedAmount value={balance} /> : undefined}
      active={active}
      onClick={onClick}
      text={
        <React.Fragment>
          <AccountSwitchItemName>{name}</AccountSwitchItemName>
          <AccountSwitchItemTransactions>
            {intl.get('cash_flow_transaction.switch_item', {
              value: uncategorizedTransactionsCount ?? 0,
            })}
          </AccountSwitchItemTransactions>

          <AccountSwitchItemUpdatedAt></AccountSwitchItemUpdatedAt>
        </React.Fragment>
      }
    />
  );
}

const DetailsBarSkeletonBase = styled.div`
  letter-spacing: 10px;
  margin-right: 10px;
  margin-left: 10px;
  font-size: 8px;
  width: 140px;
`;

const AccountBalanceItemWrap = styled.div`
  margin-left: 18px;
`;

const AccountTransactionDetailsWrap = styled.div`
  display: flex;
  background: var(--color-bank-transactions-details-bar-background);
  color: var(--color-bank-transactions-details-bar-text);
  border-bottom: 1px solid var(--color-bank-transactions-details-bar-divider);
  padding: 0 22px;
  height: 42px;
  align-items: center;
  overflow-x: auto;
  white-space: nowrap;
  scrollbar-width: none;

  > * {
    flex: none;
  }
`;
const AccountSwitchText = styled.div`
  font-weight: 600;
  font-size: 14px;
`;

const AccountBalanceAmount = styled.span`
  font-weight: 600;
  display: inline-block;
  margin-left: 10px;
`;

const AccountSwitchItemName = styled.div`
  font-weight: 600;
`;
const AccountSwitchItemTransactions = styled.div`
  font-size: 12px;
  opacity: 0.7;
`;

const AccountSwitchItemUpdatedAt = styled.div`
  font-size: 12px;
  opacity: 0.5;
`;

const AccountSwitchMenu = styled(Menu)`
  max-height: 320px;
  overflow-y: auto;
`;

const AccountSwitchButtonBase = styled(Button)`
  .${NS}-button-text {
    margin-right: 5px;
  }
`;
