import React from 'react';
import { QuickCustomerFormDrawer } from './QuickCustomerFormDrawer';
import {
  DrawerHeaderContent,
  DrawerBody,
  FormattedMessage as T,
} from '@/components';
import { DRAWERS } from '@/constants/drawers';

interface QuickCreateCustomerDrawerContentProps {
  displayName?: string;
  companyName?: string;
  autofillRef?: number;
}

/**
 * Quick create/edit customer drawer.
 */
export function QuickCreateCustomerDrawerContent({
  displayName,
  companyName,
  autofillRef,
}: QuickCreateCustomerDrawerContentProps) {
  return (
    <React.Fragment>
      <DrawerHeaderContent
        name={DRAWERS.QUICK_CREATE_CUSTOMER}
        title={<T id={'create_a_new_customer'} />}
      />
      <DrawerBody>
        <QuickCustomerFormDrawer
          displayName={displayName}
          companyName={companyName}
          autofillRef={autofillRef}
        />
      </DrawerBody>
    </React.Fragment>
  );
}
