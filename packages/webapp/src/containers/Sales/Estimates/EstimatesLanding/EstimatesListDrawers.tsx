import { DRAWERS } from '@/constants/drawers';
import { EstimateSendMailDrawer } from '@/containers/Sales/Estimates/EstimateSendMailDrawer';

export function EstimatesListDrawers() {
  return (
    <>
      <EstimateSendMailDrawer name={DRAWERS.ESTIMATE_SEND_MAIL} />
    </>
  );
}
