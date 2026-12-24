import React, { createContext, useState } from 'react';
import type {
  Bill,
  CreateBillBody,
  EditBillBody,
  Vendor,
  Item,
  AccountsList,
  WarehousesListResponse,
  BranchesListResponse,
  TaxRatesListResponse,
} from '@bigcapital/sdk-ts';
import { DashboardInsider } from '@/components/Dashboard';
import { Features } from '@/constants';
import {
  useAccounts,
  useVendors,
  useItems,
  useBill,
  useWarehouses,
  useBranches,
  useSettings,
  useCreateBill,
  useEditBill,
} from '@/hooks/query';
import { useTaxRates } from '@/hooks/query/tax-rates';
import { useFeatureCan } from '@/hooks/state';

type BillFormSubmitPayload = {
  redirect?: boolean;
  status?: boolean;
  resetForm?: boolean;
};
type BillFormContextValue = {
  accounts: AccountsList | undefined;
  vendors: Vendor[];
  items: Item[];
  bill: Bill | undefined;
  /** The bill being duplicated when creating a new bill from an existing one. */
  duplicateSourceBill: Bill | undefined;
  warehouses: WarehousesListResponse;
  branches: BranchesListResponse;
  taxRates: TaxRatesListResponse | undefined;
  submitPayload: BillFormSubmitPayload;
  isNewMode: boolean;
  /** The total printed on the document the bill is filled from. */
  documentTotal: number | null;

  isSettingLoading: boolean;
  isBillLoading: boolean;
  isAccountsLoading: boolean;
  isItemsLoading: boolean;
  isVendorsLoading: boolean;
  isFeatureLoading: boolean;
  isBranchesLoading: boolean;
  isWarehousesLoading: boolean;
  isBranchesSuccess: boolean;
  isWarehousesSuccess: boolean;
  isTaxRatesLoading: boolean;

  createBillMutate: (values: CreateBillBody) => Promise<{ id: number }>;
  editBillMutate: (args: [number, EditBillBody]) => Promise<void>;
  setSubmitPayload: React.Dispatch<React.SetStateAction<BillFormSubmitPayload>>;
  setDocumentTotal: (total: number | null) => void;
};

const BillFormContext = createContext<BillFormContextValue | undefined>(
  undefined,
);

// Filter all purchasable items only.
const stringifiedFilterRoles = JSON.stringify([
  {
    index: 1,
    fieldKey: 'purchasable',
    value: true,
    condition: '&&',
    comparator: 'equals',
  },
  {
    index: 2,
    fieldKey: 'active',
    value: true,
    condition: '&&',
    comparator: 'equals',
  },
]);

type BillFormProviderProps = {
  billId?: number;
  duplicateFromBillId?: number;
  children?: React.ReactNode;
};

/**
 * Bill form provider.
 */
function BillFormProvider({
  billId,
  duplicateFromBillId,
  ...props
}: BillFormProviderProps) {
  // Features guard.
  const { featureCan } = useFeatureCan();
  const isWarehouseFeatureCan = featureCan(Features.Warehouses);
  const isBranchFeatureCan = featureCan(Features.Branches);
  const isSalesTaxFeatureCan = featureCan(Features.SalesTax);
  // Handle fetch accounts.
  const { data: accounts, isLoading: isAccountsLoading } = useAccounts();

  // Handle fetch vendors data table
  const { data: vendorsData, isLoading: isVendorsLoading } = useVendors({
    page_size: 10000,
  });
  // Handle fetch Items data table or list
  const { data: itemsData, isLoading: isItemsLoading } = useItems({
    page_size: 10000,
    stringified_filter_roles: stringifiedFilterRoles,
  });
  // Handle fetch bill details.
  const { data: bill, isLoading: isBillLoading } = useBill(billId, {
    enabled: !!billId,
  });

  // Handle fetch the bill to duplicate from.
  const { data: duplicateSourceBill, isLoading: isDuplicateSourceLoading } =
    useBill(duplicateFromBillId, { enabled: !billId && !!duplicateFromBillId });

  // Fetch warehouses list.
  const {
    data: warehouses,
    isLoading: isWarehousesLoading,
    isSuccess: isWarehousesSuccess,
  } = useWarehouses({}, { enabled: isWarehouseFeatureCan });

  // Fetches the branches list.
  const {
    data: branches,
    isLoading: isBranchesLoading,
    isSuccess: isBranchesSuccess,
  } = useBranches({}, { enabled: isBranchFeatureCan });

  // Fetch tax rates.
  const { data: taxRates, isLoading: isTaxRatesLoading } = useTaxRates({
    enabled: isSalesTaxFeatureCan,
  });

  // Handle fetching bill settings.
  const { isFetching: isSettingLoading } = useSettings();

  // Form submit payload.
  const [submitPayload, setSubmitPayload] = useState<BillFormSubmitPayload>({});

  const [documentTotal, setDocumentTotal] = useState<number | null>(null);

  // Create and edit bills mutations.
  const { mutateAsync: createBillMutate } = useCreateBill();
  const { mutateAsync: editBillMutate } = useEditBill();

  const isNewMode = !billId;

  // Determines whether the warehouse and branches are loading.
  const isFeatureLoading =
    isWarehousesLoading || isBranchesLoading || isTaxRatesLoading;

  const provider: BillFormContextValue = {
    accounts: accounts ?? [],
    vendors: vendorsData?.data ?? [],
    items: itemsData?.data ?? [],
    bill,
    duplicateSourceBill,
    warehouses: warehouses ?? [],
    branches: branches ?? [],
    taxRates: taxRates ?? [],
    submitPayload,
    isNewMode,
    documentTotal,

    isSettingLoading,
    isBillLoading,
    isAccountsLoading,
    isItemsLoading,
    isVendorsLoading,
    isFeatureLoading,
    isBranchesLoading,
    isWarehousesLoading,
    isBranchesSuccess,
    isWarehousesSuccess,
    isTaxRatesLoading,

    createBillMutate,
    editBillMutate,
    setSubmitPayload,
    setDocumentTotal,
  };

  return (
    <DashboardInsider
      loading={
        isVendorsLoading ||
        isItemsLoading ||
        isAccountsLoading ||
        isBillLoading ||
        isDuplicateSourceLoading
      }
      name={'bill-form'}
    >
      <BillFormContext.Provider value={provider} {...props} />
    </DashboardInsider>
  );
}

const useBillFormContext = (): BillFormContextValue => {
  const ctx = React.useContext(BillFormContext);
  if (!ctx) {
    throw new Error(
      'useBillFormContext must be used within a BillFormProvider',
    );
  }
  return ctx;
};

export { BillFormProvider, useBillFormContext };
