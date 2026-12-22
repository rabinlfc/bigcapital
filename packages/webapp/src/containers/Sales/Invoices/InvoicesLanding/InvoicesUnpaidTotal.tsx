import { Can } from '@/components';
import { AbilitySubject, ReportsAction } from '@/constants/abilityOption';
import { UnpaidTotal } from '@/containers/UnpaidSummary/UnpaidTotal';
import { useDashboardReceivablesQuery } from '@/hooks/query/dashboard/queries';

function InvoicesUnpaidTotalContent() {
  const { data } = useDashboardReceivablesQuery({ refetchOnMount: 'always' });

  return <UnpaidTotal data={data} />;
}

/**
 * Total due on all delivered invoices, shown in the actions bar.
 */
export function InvoicesUnpaidTotal() {
  return (
    <Can I={ReportsAction.READ_AR_AGING_SUMMARY} a={AbilitySubject.Report}>
      <InvoicesUnpaidTotalContent />
    </Can>
  );
}
