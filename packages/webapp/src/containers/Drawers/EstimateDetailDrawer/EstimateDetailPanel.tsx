import { useEstimateDetailDrawerContext } from './EstimateDetailDrawerProvider';
import { EstimateDetailFooter } from './EstimateDetailFooter';
import { EstimateDetailHeader } from './EstimateDetailHeader';
import { EstimateDetailTable } from './EstimateDetailTable';
import { EstimateDetailTableFooter } from './EstimateDetailTableFooter';
import { CommercialDocBox } from '@/components';
import { AttachmentsDetails } from '@/containers/Attachments/AttachmentsList';

export function EstimateDetailTab() {
  const { estimate } = useEstimateDetailDrawerContext();

  return (
    <CommercialDocBox>
      <EstimateDetailHeader />
      <EstimateDetailTable />
      <EstimateDetailTableFooter />
      <EstimateDetailFooter />
      <AttachmentsDetails transaction={estimate} />
    </CommercialDocBox>
  );
}
