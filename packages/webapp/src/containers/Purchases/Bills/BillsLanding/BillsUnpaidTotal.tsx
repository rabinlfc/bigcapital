import { Can } from '@/components';
import { AbilitySubject, ReportsAction } from '@/constants/abilityOption';
import { UnpaidTotal } from '@/containers/UnpaidSummary/UnpaidTotal';
import { useDashboardPayablesQuery } from '@/hooks/query/dashboard/queries';

function BillsUnpaidTotalContent() {
  const { data } = useDashboardPayablesQuery({ refetchOnMount: 'always' });

  return <UnpaidTotal data={data} />;
}

/**
 * Total due on all open bills, shown in the actions bar.
 */
export function BillsUnpaidTotal() {
  return (
    <Can I={ReportsAction.READ_AP_AGING_SUMMARY} a={AbilitySubject.Report}>
      <BillsUnpaidTotalContent />
    </Can>
  );
}
