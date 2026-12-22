import { useFormikContext } from 'formik';
import intl from 'react-intl-universal';
import { useBillFormContext } from './BillFormProvider';
import { filterNonZeroEntries, type BillFormValues } from './utils';
import type { AccountsList, Vendor } from '@bigcapital/sdk-ts';
import type { FormikErrors } from 'formik';
import { nestedArrayToflatten } from '@/utils';

/** Codes of the accounts that the bills of the lab vendors are posted to. */
export const LAB_ACCOUNT_CODES = ['5101', '5102', '5103'];

/** Matches "Lab", "Labs", "Laboratory" and "Laboratories" as whole words. */
const LAB_VENDOR_NAME = /\blab(s|oratory|oratories)?\b/i;

const isLabVendor = (vendor: Vendor): boolean =>
  [vendor.displayName, vendor.companyName].some(
    (name) => !!name && LAB_VENDOR_NAME.test(name),
  );

/**
 * Retrieves the only accounts ids allowed on the bill lines of the given vendor,
 * or undefined if the vendor isn't a lab or the organization has no lab accounts.
 */
export function getLabAccountsIds(
  vendorId: string | number,
  vendors: Vendor[],
  accounts: AccountsList | undefined,
): number[] | undefined {
  const vendor = vendors.find(({ id }) => id === Number(vendorId));

  if (!vendor || !isLabVendor(vendor)) return undefined;

  // The accounts are a tree, the lab accounts are nested under their parent.
  const flatAccounts = nestedArrayToflatten(accounts ?? []) as AccountsList;
  const accountsIds = flatAccounts
    .filter(({ code }) => !!code && LAB_ACCOUNT_CODES.includes(code))
    .map(({ id }) => id as number);

  return accountsIds.length > 0 ? accountsIds : undefined;
}

/**
 * Validates that all the filled lines are posted to one of the allowed accounts.
 */
export function validateLabAccounts(
  values: BillFormValues,
  allowedAccountsIds: number[] | undefined,
): FormikErrors<BillFormValues> {
  if (!allowedAccountsIds) return {};

  const isInvalid = (entry: BillFormValues['entries'][number]) =>
    filterNonZeroEntries([entry]).length > 0 &&
    !allowedAccountsIds.includes(Number(entry.costAccountId));

  if (!values.entries.some(isInvalid)) return {};

  return {
    entries: values.entries.map((entry) =>
      isInvalid(entry)
        ? { costAccountId: intl.get('bill.lab_vendor_accounts') }
        : undefined,
    ) as FormikErrors<BillFormValues>['entries'],
  };
}

/**
 * Retrieves the accounts ids allowed on the lines of the current new bill. The
 * existing bills aren't restricted, so they stay editable.
 */
export function useBillAllowedAccountsIds(): number[] | undefined {
  const { values } = useFormikContext<BillFormValues>();
  const { vendors, accounts, isNewMode } = useBillFormContext();

  return isNewMode
    ? getLabAccountsIds(values.vendorId, vendors, accounts)
    : undefined;
}
