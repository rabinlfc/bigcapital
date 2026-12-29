import { Button, Menu, Popover } from '@blueprintjs/core';
import { DotsThreeIcon } from '@blueprintjs/icons/next';
import classNames from 'classnames';
import { useId, useState } from 'react';
import intl from 'react-intl-universal';
import { Link } from 'react-router-dom';
import { formatDashboardAmount } from '../dashboardFormat';
import { DashboardMoney } from '../DashboardSensitiveData';
import styles from './AccountCards.module.css';
import {
  getAccountCardKind,
  getAccountCardStatus,
  getAccountCardTheme,
  getBalanceDifference,
} from './accountCardUtils';
import type { AccountCardStatus, BankingAccount } from './accountCardUtils';
import { FetchFromPlaidMenuItem } from '@/containers/CashFlow/CashFlowAccounts/FetchFromPlaidMenuItem';

interface AccountCardProps {
  account: BankingAccount;
  showSensitiveData: boolean;
  canReconcile: boolean;
  canFetch: boolean;
}

function statusLabel(status: AccountCardStatus) {
  switch (status.type) {
    case 'balanced':
      return intl.get('homepage.account_cards.balanced');
    case 'pending':
      return intl.get('homepage.account_cards.to_reconcile', {
        count: status.count,
      });
    case 'different':
      return intl.get('homepage.account_cards.out_of_balance');
    case 'clear':
      return intl.get('homepage.account_cards.nothing_to_reconcile');
  }
}

function DoubleTick() {
  return (
    <svg
      width={20}
      height={14}
      viewBox="0 0 20 14"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M1.5 7.5 5 11l7.5-8M9.5 10.5l.5.5 7.5-8" />
    </svg>
  );
}

function IssuerMark({ account }: { account: BankingAccount }) {
  const [hasLogoFailed, setHasLogoFailed] = useState(false);
  const issuer = account.plaidInstitutionName;

  return (
    <span className={styles.issuer}>
      {account.plaidInstitutionLogo && !hasLogoFailed && (
        <img
          className={styles.logo}
          src={account.plaidInstitutionLogo}
          alt=""
          onError={() => setHasLogoFailed(true)}
        />
      )}
      {issuer && <span className={styles.issuerName}>{issuer}</span>}
    </span>
  );
}

/** An account drawn as its bank card, with its reconciliation state below. */
export function AccountCard({
  account,
  showSensitiveData,
  canReconcile,
  canFetch,
}: AccountCardProps) {
  const titleId = useId();
  const status = getAccountCardStatus(account);
  const difference = getBalanceDifference(account);
  // The account page has no uncategorized tab when there is nothing in it.
  const transactionsTab =
    account.uncategorizedTransactionsCount > 0 ? 'uncategorized' : 'all';
  const transactionsRoute = `/bank-accounts/${account.id}/transactions?filter=${transactionsTab}`;

  // Ledger lines are cleared in the reconcile page, feed lines in the account.
  const statusRoute =
    difference === null && canReconcile && account.isReconciliationSupported
      ? `/reconcile?accountId=${account.id}`
      : transactionsRoute;

  const money = (amount: number) => (
    <DashboardMoney
      amount={amount}
      visible={showSensitiveData}
      format={(value) => formatDashboardAmount(value, account.currencyCode)}
    />
  );

  return (
    <section className={styles.card} aria-labelledby={titleId}>
      <Link
        to={transactionsRoute}
        className={classNames(
          styles.face,
          styles[getAccountCardTheme(account)],
          { [styles.withActions]: canFetch },
        )}
      >
        <span className={styles.faceRow}>
          <IssuerMark account={account} />
          <span className={styles.kind}>
            {intl.get(`homepage.account_cards.${getAccountCardKind(account)}`)}
          </span>
        </span>
        <span className={styles.balance}>
          <span className={styles.amount}>{money(account.amount ?? 0)}</span>
          <span className={styles.caption}>
            {intl.get('homepage.bank_account.book_balance')}
          </span>
        </span>
        <span className={styles.faceRow}>
          <h2 className={styles.name} id={titleId}>
            {account.name.trim()}
          </h2>
          {account.accountMask && showSensitiveData && (
            <span className={styles.mask}>•••• {account.accountMask}</span>
          )}
        </span>
      </Link>
      {/* Beside the face, as a button cannot be nested in its link. */}
      {canFetch && (
        <div className={styles.actions}>
          <Popover
            minimal
            placement="bottom-end"
            content={
              <Menu>
                <FetchFromPlaidMenuItem account={account} />
              </Menu>
            }
          >
            <Button
              minimal
              small
              className={styles.actionsButton}
              icon={<DotsThreeIcon style={{ transform: 'rotate(90deg)' }} />}
              aria-label={intl.get('cash_flow.accounts.actions', {
                name: account.name.trim(),
              })}
            />
          </Popover>
        </div>
      )}
      <div className={styles.footer}>
        {difference !== null && (
          <div className={styles.bankBalance}>
            <span>{intl.get('homepage.bank_account.bank_balance')}</span>
            <span className={styles.figure}>{money(account.bankBalance)}</span>
          </div>
        )}
        <div className={styles.statusRow}>
          {status.type === 'pending' ? (
            <Link
              to={statusRoute}
              className={classNames(styles.status, styles.pending)}
            >
              {statusLabel(status)}
            </Link>
          ) : (
            <span
              className={classNames(styles.status, {
                [styles.balanced]: status.type === 'balanced',
                [styles.different]: status.type === 'different',
              })}
            >
              {status.type === 'balanced' && <DoubleTick />}
              {statusLabel(status)}
            </span>
          )}
          {difference ? (
            <span
              className={styles.figure}
              title={intl.get('homepage.bank_account.balance_difference')}
            >
              {money(difference)}
            </span>
          ) : null}
        </div>
      </div>
    </section>
  );
}
