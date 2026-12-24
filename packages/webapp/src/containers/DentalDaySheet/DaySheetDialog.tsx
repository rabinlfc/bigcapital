import {
  Button,
  Callout,
  Classes,
  Dialog,
  Intent,
  Tag,
} from '@blueprintjs/core';
import moment from 'moment';
import { Fragment, useState } from 'react';
import intl from 'react-intl-universal';
import styles from './DentalDaySheet.module.scss';
import { DEPOSIT_CHANNELS } from './depositChannels';
import {
  DuplicateDepositError,
  useCreateDepositInvoices,
  useDepositInvoices,
} from './useDepositInvoices';
import {
  DATE_FORMAT,
  cleanDayAmounts,
  findDuplicateInvoice,
  getInvoiceAmount,
  isFilledAmount,
  sumDayAmounts,
} from './utils';
import type { DayAmounts } from './utils';
import { AppToaster, MoneyInputGroup } from '@/components';
import { DRAWERS } from '@/constants/drawers';
import { useDrawerActions } from '@/hooks/state';

interface DaySheetDialogProps {
  date: string;
  amounts: DayAmounts | undefined;
  formatAmount: (amount: number) => string;
  onSave: (date: string, amounts: DayAmounts) => void;
  onClose: () => void;
}

const showToast = (message: string, intent: Intent) =>
  AppToaster.show({ message, intent });

/** Each channel starts with one input. */
const getInitialAmounts = (amounts: DayAmounts = {}): DayAmounts =>
  Object.fromEntries(
    DEPOSIT_CHANNELS.map(({ key }) => [
      key,
      amounts[key]?.length ? amounts[key] : [''],
    ]),
  );

/** Form of the deposits received in the given day. */
export function DaySheetDialog({
  date,
  amounts: savedAmounts,
  formatAmount,
  onSave,
  onClose,
}: DaySheetDialogProps) {
  const [amounts, setAmounts] = useState(() => getInitialAmounts(savedAmounts));
  const [isCreating, setIsCreating] = useState(false);
  const { openDrawer } = useDrawerActions();

  const { invoices, isLoading, isError } = useDepositInvoices(date, date);
  const {
    createInvoices,
    missing,
    isLoading: isSetupLoading,
  } = useCreateDepositInvoices();

  const filledAmounts = cleanDayAmounts(amounts);
  const invoicesCount = Object.values(filledAmounts).flat().length;
  const hasDuplicate = Object.entries(filledAmounts).some(([key, values]) =>
    values.some((amount) => findDuplicateInvoice(invoices, key, amount)),
  );

  const setChannelAmounts = (
    key: string,
    update: (channelAmounts: string[]) => string[],
  ) => setAmounts((current) => ({ ...current, [key]: update(current[key]) }));

  const save = (nextAmounts: DayAmounts): boolean => {
    try {
      onSave(date, nextAmounts);
      return true;
    } catch {
      // The browser storage is full or blocked.
      showToast(intl.get('dental_day_sheet.save_failed'), Intent.DANGER);
      return false;
    }
  };

  const handleSave = () => {
    if (!save(amounts)) return;
    showToast(intl.get('dental_day_sheet.saved'), Intent.SUCCESS);
    onClose();
  };

  const handleCreateInvoices = async () => {
    if (!save(amounts)) return;
    setIsCreating(true);
    try {
      const created = await createInvoices(date, amounts, (remaining) => {
        setAmounts(getInitialAmounts(remaining));
        save(remaining);
      });
      AppToaster.show({
        message: (
          <>
            {intl.get('dental_day_sheet.invoices_created', { numbers: '' })}{' '}
            {created.map(({ id, invoiceNo }, index) => (
              <Fragment key={id}>
                {index > 0 && ', '}
                <button
                  type="button"
                  className={styles.toastLink}
                  onClick={() =>
                    openDrawer(DRAWERS.INVOICE_DETAILS, { invoiceId: id })
                  }
                >
                  {invoiceNo}
                </button>
              </Fragment>
            ))}
          </>
        ),
        intent: Intent.SUCCESS,
        timeout: 10000,
      });
      onClose();
    } catch (error) {
      showToast(
        error instanceof DuplicateDepositError
          ? intl.get('dental_day_sheet.duplicate', {
              number: error.invoiceNo,
            })
          : intl.get('dental_day_sheet.create_failed'),
        Intent.DANGER,
      );
      setIsCreating(false);
    }
  };

  return (
    <Dialog
      isOpen
      title={moment(date, DATE_FORMAT).format('dddd, LL')}
      className={styles.dialog}
      onClose={onClose}
      canOutsideClickClose={false}
      canEscapeKeyClose={!isCreating}
      isCloseButtonShown={!isCreating}
    >
      <div className={Classes.DIALOG_BODY}>
        {missing.length > 0 && (
          <Callout intent={Intent.WARNING} className={styles.callout}>
            {intl.get('dental_day_sheet.missing', {
              names: missing.join(', '),
            })}
          </Callout>
        )}
        {isError && (
          <Callout intent={Intent.DANGER} className={styles.callout}>
            {intl.get('dental_day_sheet.load_failed')}
          </Callout>
        )}

        {DEPOSIT_CHANNELS.map(
          ({ key, label, feeBasisPoints }, channelIndex) => (
            <fieldset
              key={key}
              className={styles.channel}
              disabled={isCreating}
            >
              <legend className={styles.srOnly}>{intl.get(label)}</legend>
              <div className={styles.channelLabel}>
                <span aria-hidden>{intl.get(label)}</span>
                {invoices
                  .filter(({ channelKey }) => channelKey === key)
                  .map((invoice) => (
                    <Tag key={invoice.id} minimal round intent={Intent.SUCCESS}>
                      {invoice.invoiceNo} · {formatAmount(invoice.total)}
                    </Tag>
                  ))}
              </div>

              <div className={styles.amounts}>
                {amounts[key].map((amount, index) => {
                  const duplicate = findDuplicateInvoice(invoices, key, amount);
                  return (
                    <div key={index}>
                      <div className={styles.amount}>
                        <MoneyInputGroup
                          value={amount}
                          onChange={(value?: string) =>
                            setChannelAmounts(key, (current) =>
                              current.map((previous, position) =>
                                position === index ? (value ?? '') : previous,
                              ),
                            )
                          }
                          allowNegativeValue={false}
                          disabled={isCreating}
                          placeholder="0.00"
                          aria-label={`${intl.get(label)} ${index + 1}`}
                          autoFocus={channelIndex === 0 && index === 0}
                        />
                        {amounts[key].length > 1 && (
                          <Button
                            variant="minimal"
                            icon="cross"
                            aria-label={intl.get('dental_day_sheet.remove')}
                            onClick={() =>
                              setChannelAmounts(key, (current) =>
                                current.filter(
                                  (_, position) => position !== index,
                                ),
                              )
                            }
                          />
                        )}
                      </div>
                      {!!feeBasisPoints && isFilledAmount(amount) && (
                        <p className={styles.fee}>
                          {intl.get('dental_day_sheet.after_fee', {
                            amount: formatAmount(getInvoiceAmount(key, amount)),
                            fee: feeBasisPoints / 100,
                          })}
                        </p>
                      )}
                      {duplicate && (
                        <p className={styles.error} role="alert">
                          {intl.get('dental_day_sheet.duplicate', {
                            number: duplicate.invoiceNo,
                          })}
                        </p>
                      )}
                    </div>
                  );
                })}
                <Button
                  variant="minimal"
                  size="small"
                  icon="plus"
                  text={intl.get('dental_day_sheet.add_deposit')}
                  aria-label={`${intl.get('dental_day_sheet.add_deposit')} · ${intl.get(label)}`}
                  onClick={() =>
                    setChannelAmounts(key, (current) => [...current, ''])
                  }
                />
              </div>
            </fieldset>
          ),
        )}

        <div className={styles.total}>
          <span>{intl.get('dental_day_sheet.to_invoice')}</span>
          <strong>{formatAmount(sumDayAmounts(filledAmounts))}</strong>
        </div>
      </div>

      <div className={Classes.DIALOG_FOOTER}>
        <div className={Classes.DIALOG_FOOTER_ACTIONS}>
          <Button
            text={intl.get('cancel')}
            onClick={onClose}
            disabled={isCreating}
          />
          <Button
            text={intl.get('save')}
            onClick={handleSave}
            disabled={isCreating}
          />
          <Button
            intent={Intent.PRIMARY}
            text={intl.get('dental_day_sheet.save_and_create', {
              count: invoicesCount,
            })}
            onClick={handleCreateInvoices}
            loading={isCreating}
            disabled={
              invoicesCount === 0 ||
              hasDuplicate ||
              isLoading ||
              isError ||
              isSetupLoading ||
              missing.length > 0
            }
          />
        </div>
      </div>
    </Dialog>
  );
}
