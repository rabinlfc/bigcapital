import { DRAWERS } from '@/constants/drawers';
import { CategorizeTransactionDrawer } from '@/containers/CashFlow/CategorizeTransaction/drawers/CategorizeTransactionDrawer/CategorizeTransactionDrawer';
import { index as AccountDrawer } from '@/containers/Drawers/AccountDrawer';

export function CashFlowDrawers() {
  return (
    <>
      <AccountDrawer name={DRAWERS.ACCOUNT_DETAILS} />
      <CategorizeTransactionDrawer name={DRAWERS.CATEGORIZE_TRANSACTION} />
    </>
  );
}
