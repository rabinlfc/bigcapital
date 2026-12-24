import * as FF from 'fp-ts/function';
import { lazy } from 'react';
import { Drawer, DrawerSuspense } from '@/components';
import { withDrawers } from '@/containers/Drawer/withDrawers';

const QuickCreateCustomerDrawerContent = lazy(() =>
  import('./QuickCreateCustomerDrawerContent').then((m) => ({
    default: m.QuickCreateCustomerDrawerContent,
  })),
);

interface QuickCreateCustomerDrawerProps {
  name: string;
  isOpen: boolean;
  payload: { autofillRef?: number; displayName?: string; companyName?: string };
}

/**
 * Quick Create customer
 */
function QuickCreateCustomerDrawer({
  name,

  // #withDrawer
  isOpen,
  payload: { autofillRef, displayName, companyName },
}: QuickCreateCustomerDrawerProps) {
  return (
    <Drawer
      isOpen={isOpen}
      name={name}
      style={{ minWidth: '700px', maxWidth: '900px' }}
      size={'80%'}
    >
      <DrawerSuspense>
        <QuickCreateCustomerDrawerContent
          displayName={displayName}
          companyName={companyName}
          autofillRef={autofillRef}
        />
      </DrawerSuspense>
    </Drawer>
  );
}

export const index = FF.pipe(QuickCreateCustomerDrawer, withDrawers());
