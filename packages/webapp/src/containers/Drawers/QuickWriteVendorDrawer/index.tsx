import * as FF from 'fp-ts/function';
import { lazy } from 'react';
import { Drawer, DrawerSuspense } from '@/components';
import { withDrawers } from '@/containers/Drawer/withDrawers';

const QuickWriteVendorDrawerContent = lazy(() =>
  import('./QuickWriteVendorDrawerContent').then((m) => ({
    default: m.QuickWriteVendorDrawerContent,
  })),
);

interface QuickWriteVendorDrawerProps {
  name: string;
  isOpen: boolean;
  payload: { displayName?: string; companyName?: string; autofillRef?: number };
}

/**
 * Quick Write vendor.
 */
function QuickWriteVendorDrawer({
  name,

  // #withDrawer
  isOpen,
  payload: { displayName, companyName, autofillRef },
}: QuickWriteVendorDrawerProps) {
  return (
    <Drawer
      isOpen={isOpen}
      name={name}
      style={{ minWidth: '700px', maxWidth: '900px' }}
      size={'80%'}
    >
      <DrawerSuspense>
        <QuickWriteVendorDrawerContent
          displayName={displayName}
          companyName={companyName}
          autofillRef={autofillRef}
        />
      </DrawerSuspense>
    </Drawer>
  );
}

export const index = FF.pipe(QuickWriteVendorDrawer, withDrawers());
