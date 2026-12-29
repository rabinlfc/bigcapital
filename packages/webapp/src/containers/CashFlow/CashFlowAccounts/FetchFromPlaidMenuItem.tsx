import { Intent, MenuItem } from '@blueprintjs/core';
import { ArrowsCwIcon } from '@blueprintjs/icons/next';
import intl from 'react-intl-universal';
import type { BankingAccountsListResponse } from '@bigcapital/sdk-ts';
import { AppToaster } from '@/components';
import { useUpdateBankAccount } from '@/hooks/query/banking';

type Account = BankingAccountsListResponse[number];

/** Only Plaid-connected accounts with active, unpaused feeds can be fetched. */
export function canFetchFromPlaid(account: Account): boolean {
  return Boolean(
    account.isSyncingOwner && account.isFeedsActive && !account.isFeedsPaused,
  );
}

/**
 * Queues a fetch of the account's latest transactions from Plaid; they arrive
 * in the background and the page refreshes when they land. Disabled, with the
 * reason, when the account has no running feed.
 */
export function FetchFromPlaidMenuItem({ account }: { account: Account }) {
  const { mutateAsync: fetchFromPlaid } = useUpdateBankAccount();
  const canFetch = canFetchFromPlaid(account);
  const isPaused =
    account.isSyncingOwner && account.isFeedsActive && account.isFeedsPaused;

  const handleClick = () => {
    fetchFromPlaid({ bankAccountId: account.id })
      .then(() => {
        AppToaster.show({
          message: intl.get('banking.fetch_from_plaid.queued'),
          intent: Intent.SUCCESS,
        });
      })
      .catch(() => {
        AppToaster.show({
          message: intl.get('banking.fetch_from_plaid.failed'),
          intent: Intent.DANGER,
        });
      });
  };

  return (
    <MenuItem
      icon={<ArrowsCwIcon />}
      text={intl.get('banking.fetch_from_plaid')}
      disabled={!canFetch}
      label={
        canFetch
          ? undefined
          : intl.get(
              isPaused
                ? 'cash_flow.accounts.paused'
                : 'cash_flow.accounts.not_connected',
            )
      }
      onClick={handleClick}
    />
  );
}
