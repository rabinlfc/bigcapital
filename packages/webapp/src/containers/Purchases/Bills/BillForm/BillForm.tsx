import { Intent } from '@blueprintjs/core';
import { css } from '@emotion/css';
import { Formik, Form, type FormikHelpers } from 'formik';
import { isEmpty } from 'lodash';
import { useMemo } from 'react';
import intl from 'react-intl-universal';
import { useHistory } from 'react-router-dom';
import { BillDocumentAutofill } from './BillDocumentAutofill';
import { BillFloatingActions } from './BillFloatingActions';
import { EditBillFormSchema, CreateBillFormSchema } from './BillForm.schema';
import { BillFormEntriesActions } from './BillFormEntriesActions';
import { BillFormFooter } from './BillFormFooter';
import { BillFormHeader } from './BillFormHeader';
import { useBillFormContext } from './BillFormProvider';
import { BillFormTopBar } from './BillFormTopBar';
import { BillFormBody as BillItemsEntriesEditor } from './BillItemsEntriesEditor';
import { DuplicateBillsCallout } from './DuplicateBills';
import { getLabAccountsIds, validateLabAccounts } from './labVendorRule';
import { useConfirmDuplicateBills } from './useConfirmDuplicateBills';
import {
  defaultBill,
  filterNonZeroEntries,
  transformToEditForm,
  transformToDuplicateForm,
  transformFormValuesToRequest,
  handleErrors,
  type BillFormValues,
} from './utils';
import { AppToaster, Box } from '@/components';
import { PageForm } from '@/components/PageForm';
import { DRAWERS } from '@/constants/drawers';
import { usePrefilledAttachments } from '@/containers/Attachments/usePrefilledAttachments';
import { useCurrentOrganizationBaseCurrency } from '@/hooks/query';
import { useDrawerActions } from '@/hooks/state';
import { safeSumBy } from '@/utils';

type BillSubmitError = {
  data?: { errors?: { type: string }[] };
};

/**
 * Bill form.
 */
function BillFormInner() {
  const baseCurrency = useCurrentOrganizationBaseCurrency();

  const history = useHistory();
  const { openDrawer } = useDrawerActions();

  // Bill form context.
  const {
    bill,
    vendors,
    accounts,
    duplicateSourceBill,
    isNewMode,
    submitPayload,
    createBillMutate,
    editBillMutate,
  } = useBillFormContext();

  // Attachments of the document that the transaction is created from.
  const prefilledAttachments = usePrefilledAttachments();

  const { confirmDuplicates, duplicatesAlert } = useConfirmDuplicateBills();

  // Initial values in create and edit mode.
  const initialValues = useMemo<BillFormValues>(
    () => ({
      ...(!isEmpty(bill)
        ? transformToEditForm(bill!)
        : !isEmpty(duplicateSourceBill)
          ? transformToDuplicateForm(duplicateSourceBill!)
          : {
              ...defaultBill,
              currencyCode: baseCurrency ?? '',
              attachments: prefilledAttachments,
            }),
    }),
    [bill, duplicateSourceBill, baseCurrency, prefilledAttachments],
  );

  // The new bills of the lab vendors are posted to the lab accounts only.
  const handleValidate = (values: BillFormValues) =>
    isNewMode
      ? validateLabAccounts(
          values,
          getLabAccountsIds(values.vendorId, vendors, accounts),
        )
      : {};

  // Handles form submit.
  const handleFormSubmit = async (
    values: BillFormValues,
    { setSubmitting, setErrors, resetForm }: FormikHelpers<BillFormValues>,
  ) => {
    const entries = filterNonZeroEntries(values.entries);
    const totalQuantity = safeSumBy(entries, 'quantity');

    if (totalQuantity === 0) {
      AppToaster.show({
        message: intl.get('quantity_cannot_be_zero_or_empty'),
        intent: Intent.DANGER,
      });
      setSubmitting(false);
      return;
    }
    if (isNewMode && !(await confirmDuplicates(values))) {
      setSubmitting(false);
      return;
    }
    const form = {
      ...transformFormValuesToRequest(values),
      open: submitPayload.status,
    };
    // Handle the request success.
    const onSuccess = (created?: { id: number }) => {
      AppToaster.show({
        message: intl.get(
          isNewMode
            ? 'the_bill_has_been_created_successfully'
            : 'the_bill_has_been_edited_successfully',
        ),
        intent: Intent.SUCCESS,
        ...(created?.id && {
          timeout: 10000,
          action: {
            text: intl.get('view_details'),
            onClick: () =>
              openDrawer(DRAWERS.BILL_DETAILS, { billId: created.id }),
          },
        }),
      });
      setSubmitting(false);

      if (submitPayload.redirect) {
        history.push('/bills');
      }
      if (submitPayload.resetForm) {
        // The prefilled document belongs to the saved transaction only.
        resetForm(
          isNewMode
            ? { values: { ...initialValues, attachments: [] } }
            : undefined,
        );
      }
    };
    // Handle the request error.
    const onError = (error: BillSubmitError) => {
      handleErrors(error?.data?.errors ?? [], { setErrors });
      setSubmitting(false);
    };
    // Formik lets the form be submitted again once this promise settles.
    if (isNewMode) {
      await createBillMutate(form).then(onSuccess).catch(onError);
    } else {
      await editBillMutate([bill!.id, form])
        .then(() => onSuccess())
        .catch(onError);
    }
  };

  return (
    <Formik
      validationSchema={isNewMode ? CreateBillFormSchema : EditBillFormSchema}
      validate={handleValidate}
      initialValues={initialValues}
      onSubmit={handleFormSubmit}
    >
      <Form
        className={css({
          overflow: 'hidden',
          display: 'flex',
          flexDirection: 'column',
          flex: 1,
        })}
      >
        <PageForm flex={1}>
          <PageForm.Body>
            <BillFormTopBar />
            <BillDocumentAutofill />
            <BillFormHeader />
            <DuplicateBillsCallout />

            <Box p="18px var(--page-form-gutter) 0">
              <BillFormEntriesActions />
              <BillItemsEntriesEditor />
            </Box>
            <BillFormFooter />
          </PageForm.Body>

          <PageForm.Footer>
            <BillFloatingActions />
          </PageForm.Footer>
        </PageForm>
        {duplicatesAlert}
      </Form>
    </Formik>
  );
}
export const BillForm = BillFormInner;
