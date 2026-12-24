import classNames from 'classnames';
import intl from 'react-intl-universal';
import { useHomepageVisibility } from '../HomepageProvider';
import { AccountCard } from './AccountCard';
import styles from './AccountCards.module.css';
import { selectCardAccounts } from './accountCardUtils';
import { AbilitySubject, CashflowAction } from '@/constants/abilityOption';
import { useCashflowAccounts } from '@/hooks/query/cashflow-accounts';
import { useAbilityContext } from '@/hooks/utils/useAbilityContext';
import '@/style/components/Skeleton.scss';

/** Every active bank, credit card and trade account, drawn as cards. */
export function AccountCards() {
  const { showSensitiveData } = useHomepageVisibility();
  const ability = useAbilityContext();
  const canView = ability.can(CashflowAction.View, AbilitySubject.Cashflow);
  const {
    data: accounts,
    isPending,
    isError,
  } = useCashflowAccounts(undefined, {
    enabled: canView,
    select: selectCardAccounts,
  });

  if (!canView) {
    return null;
  }
  if (isPending) {
    return (
      <div
        className={styles.cards}
        role="status"
        aria-busy="true"
        aria-label={intl.get('homepage.account_cards.loading')}
      >
        {[0, 1, 2, 3].map((index) => (
          <span
            key={index}
            className={classNames('skeleton', styles.skeleton)}
            aria-hidden="true"
          />
        ))}
      </div>
    );
  }
  if (isError && !accounts) {
    return (
      <p className={styles.error} role="alert">
        {intl.get('homepage.account_cards.unavailable')}
      </p>
    );
  }
  if (!accounts?.length) {
    return null;
  }
  const canReconcile = ability.can(
    CashflowAction.Reconcile,
    AbilitySubject.Cashflow,
  );
  const canFetch = ability.can(CashflowAction.Create, AbilitySubject.Cashflow);

  return (
    <div className={styles.cards}>
      {accounts.map((account) => (
        <AccountCard
          key={account.id}
          account={account}
          showSensitiveData={showSensitiveData}
          canReconcile={canReconcile}
          canFetch={canFetch}
        />
      ))}
    </div>
  );
}
