import { isEmpty } from 'lodash';
import React, { createContext } from 'react';
import type { InvoiceTableRow } from './components';
import type { SettingsGroup } from '@bigcapital/sdk-ts';
import { IResourceField } from '@/components/AdvancedFilter/interfaces';
import { DashboardInsider } from '@/components/Dashboard';
import {
  useResourceMeta,
  useInvoices,
  useSettingsInvoices,
} from '@/hooks/query';
import { getFieldsFromResourceMeta } from '@/utils';

interface InvoicesListProviderProps {
  query?: any;
  tableStateChanged?: boolean;
  children?: React.ReactNode;
}

export interface InvoicesListContextValue {
  invoices: InvoiceTableRow[] | undefined;
  pagination: { total?: number; [key: string]: any } | undefined;
  invoicesFields: IResourceField[];
  isInvoicesLoading: boolean;
  isInvoicesFetching: boolean;
  isResourceFetching: boolean;
  isResourceLoading: boolean;
  isEmptyStatus: boolean;
  invoiceSettings: SettingsGroup | undefined;
}

const InvoicesListContext = createContext<InvoicesListContextValue>(
  {} as InvoicesListContextValue,
);

/**
 * Invoices list data provider.
 */
function InvoicesListProvider({
  query,
  tableStateChanged,
  ...props
}: InvoicesListProviderProps) {
  const {
    data: resourceMeta,
    isLoading: isResourceLoading,
    isFetching: isResourceFetching,
  } = useResourceMeta('sale_invoices');

  const {
    data: invoicesData,
    isFetching: isInvoicesFetching,
    isLoading: isInvoicesLoading,
  } = useInvoices(query);

  const { data: invoiceSettings } = useSettingsInvoices();

  const isEmptyStatus =
    isEmpty(invoicesData?.data) && !tableStateChanged && !isInvoicesLoading;

  const provider: InvoicesListContextValue = {
    invoices: invoicesData?.data,
    pagination: invoicesData?.pagination,

    invoicesFields: resourceMeta?.fields
      ? getFieldsFromResourceMeta(resourceMeta.fields)
      : [],

    isInvoicesLoading,
    isInvoicesFetching,
    isResourceFetching,
    isResourceLoading,

    isEmptyStatus,

    invoiceSettings,
  };

  return (
    <DashboardInsider loading={isResourceLoading} name={'sales-invoices-list'}>
      <InvoicesListContext.Provider value={provider} {...props} />
    </DashboardInsider>
  );
}

const useInvoicesListContext = () => React.useContext(InvoicesListContext);

export { InvoicesListProvider, useInvoicesListContext };
