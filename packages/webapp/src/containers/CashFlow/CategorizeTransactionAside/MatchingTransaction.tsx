import { AnchorButton, Button, Intent, Tag, Text } from '@blueprintjs/core';
import {
  FastField,
  FastFieldProps,
  Formik,
  FormikHelpers,
  useFormikContext,
} from 'formik';
import * as FF from 'fp-ts/function';
import { isEmpty } from 'lodash';
import React, { useEffect, useMemo, useState } from 'react';
import { withBanking } from '../withBanking';
import { withBankingActions } from '../withBankingActions';
import styles from './CategorizeTransactionAside.module.scss';
import { useCategorizeTransactionTabsBoot } from './CategorizeTransactionTabsBoot';
import { MatchingReconcileTransactionForm } from './MatchingReconcileTransactionAside/MatchingReconcileTransactionForm';
import {
  MatchingTransactionBoot,
  useMatchingTransactionBoot,
} from './MatchingTransactionBoot';
import { MatchTransactionCheckbox } from './MatchTransactionCheckbox';
import {
  getMatchDocumentNo,
  transformToReq,
  useGetPendingAmountMatched,
  useIsShowReconcileTransactionLink,
  useNearestAmountMatch,
} from './utils';
import type { MatchTransactionCheckboxProps } from './MatchTransactionCheckbox';
import type { MatchingTransactionFormValues } from './types';
import type { WithBankingProps } from '../withBanking';
import type { WithBankingActionsProps } from '../withBankingActions';
import { AppToaster, Box, FormatNumber, Group, Stack } from '@/components';
import { useMatchUncategorizedTransaction } from '@/hooks/query/banking';
import { useIsDarkMode } from '@/hooks/useDarkMode';

/**
 * Builds the form initial values, pre-checking the first perfect match.
 * Only one is checked since each perfect match alone equals the bank
 * transaction amount; checking more would leave a non-zero pending amount.
 */
function useMatchingTransactionInitialValues(): MatchingTransactionFormValues {
  const { perfectMatches } = useMatchingTransactionBoot();

  return useMemo(() => {
    const firstPerfectMatch = perfectMatches?.[0];

    return {
      matched: firstPerfectMatch
        ? {
            [`${firstPerfectMatch.referenceType}-${firstPerfectMatch.referenceId}`]:
              true,
          }
        : {},
    };
    // Initial values are computed once on mount; refetches must not reset
    // the user's selection.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
}

interface MatchingBankTransactionFormProps {
  onSubmit: (
    values: MatchingTransactionFormValues,
    helpers: FormikHelpers<MatchingTransactionFormValues>,
  ) => void;
}

/**
 * Perfect match Formik form, with the perfect match pre-checked so it can be
 * matched right away.
 */
function PerfectMatchBankTransactionForm({
  onSubmit,
}: MatchingBankTransactionFormProps) {
  const match = useNearestAmountMatch();
  const matchKey = match ? `${match.referenceType}-${match.referenceId}` : '';

  return (
    // The key resets the form once a refetch changes the perfect match, so a
    // match that is no longer displayed can't stay checked.
    <Formik<MatchingTransactionFormValues>
      key={matchKey}
      initialValues={{ matched: matchKey ? { [matchKey]: true } : {} }}
      onSubmit={onSubmit}
    >
      <>
        <PerfectMatchBankTransactionContent />
        <MatchTransactionFooter />
      </>
    </Formik>
  );
}

/**
 * Matching bank transaction Formik form, rendered inside the boot provider
 * so the initial values can depend on the fetched matches.
 */
function MatchingBankTransactionForm({
  onSubmit,
}: MatchingBankTransactionFormProps) {
  const initialValues = useMatchingTransactionInitialValues();

  return (
    <Formik initialValues={initialValues} onSubmit={onSubmit}>
      <MatchingBankTransactionFormContent />
    </Formik>
  );
}

interface MatchingBankTransactionRootProps
  extends Pick<WithBankingActionsProps, 'closeMatchingTransactionAside'>,
    Pick<WithBankingProps, 'transactionsToCategorizeIdsSelected'> {
  /** The form that lists the matches to choose from. */
  form: React.ComponentType<MatchingBankTransactionFormProps>;
}

interface ReconcileSubmitPayload {
  refId: number;
  refType: string;
}

/**
 * Renders the bank transaction matching form.
 */
function MatchingBankTransactionRoot({
  // #withBankingActions
  closeMatchingTransactionAside,

  // #ownProps
  form: MatchForm,
}: MatchingBankTransactionRootProps) {
  const { uncategorizedTransactionIds } = useCategorizeTransactionTabsBoot();
  const { mutateAsync: matchTransaction } = useMatchUncategorizedTransaction();

  // Handles the form submitting.
  const handleSubmit = (
    values: MatchingTransactionFormValues,
    { setSubmitting }: FormikHelpers<MatchingTransactionFormValues>,
  ) => {
    const _values = transformToReq(values, uncategorizedTransactionIds);

    if (_values.matchedTransactions?.length === 0) {
      AppToaster.show({
        message: 'You should select at least one transaction for matching.',
        intent: Intent.DANGER,
      });
      return;
    }
    setSubmitting(true);
    // @ts-expect-error SDK `MatchTransactionBody.matchedTransactions` is typed
    // as `string[]` but the schema example and runtime expect objects.
    matchTransaction(_values)
      .then(() => {
        AppToaster.show({
          intent: Intent.SUCCESS,
          message: 'The bank transaction has been matched successfully.',
        });
        setSubmitting(false);
        closeMatchingTransactionAside();
      })
      .catch(
        (err: {
          response?: { data?: { errors?: Array<{ type: string }> } };
        }) => {
          if (
            err.response?.data?.errors?.find(
              (e) => e.type === 'TOTAL_MATCHING_TRANSACTIONS_INVALID',
            )
          ) {
            AppToaster.show({
              message: `The total amount does not equal the uncategorized transaction.`,
              intent: Intent.DANGER,
            });
            setSubmitting(false);
            return;
          }
          AppToaster.show({
            intent: Intent.DANGER,
            message: 'Something went wrong.',
          });
          setSubmitting(false);
        },
      );
  };

  return (
    <MatchingTransactionBoot
      uncategorizedTransactionsIds={uncategorizedTransactionIds}
    >
      <MatchForm onSubmit={handleSubmit} />
    </MatchingTransactionBoot>
  );
}

const MatchBankTransaction = FF.pipe(
  MatchingBankTransactionRoot,
  withBanking(({ transactionsToCategorizeIdsSelected }) => ({
    transactionsToCategorizeIdsSelected,
  })),
  withBankingActions,
);

/**
 * Matches the bank transaction with any of the available transactions.
 */
export function MatchingBankTransaction() {
  return <MatchBankTransaction form={MatchingBankTransactionForm} />;
}

/**
 * Matches the bank transaction with the single transaction that has the same
 * amount and the nearest date.
 */
export function PerfectMatchBankTransaction() {
  return <MatchBankTransaction form={PerfectMatchBankTransactionForm} />;
}

interface MatchingBankTransactionFormContentProps
  extends Pick<WithBankingProps, 'openReconcileMatchingTransaction'> {}

/**
 * Matching bank transaction form content.
 */
const MatchingBankTransactionFormContent = FF.pipe(
  ({
    // #withBanking — boolean state for whether the reconcile aside is open
    openReconcileMatchingTransaction,
  }: MatchingBankTransactionFormContentProps) => {
    const {
      isMatchingTransactionsFetching,
      isMatchingTransactionsSuccess,
      matches,
    } = useMatchingTransactionBoot();
    const [pending, setPending] = useState<ReconcileSubmitPayload | null>(null);

    const { setFieldValue } = useFormikContext<MatchingTransactionFormValues>();

    // This effect is responsible for automatically marking a transaction as matched
    // when the matching process is successful and not currently fetching.
    useEffect(() => {
      if (
        pending &&
        isMatchingTransactionsSuccess &&
        !isMatchingTransactionsFetching
      ) {
        const foundMatch = matches?.find(
          (m: { referenceType: string; referenceId: number }) =>
            m.referenceType === pending?.refType &&
            m.referenceId === pending?.refId,
        );
        if (foundMatch) {
          setFieldValue(`matched.${pending.refType}-${pending.refId}`, true);
        }
        setPending(null);
      }
    }, [
      isMatchingTransactionsFetching,
      isMatchingTransactionsSuccess,
      matches,
      pending,
      setFieldValue,
    ]);

    const handleReconcileFormSubmitSuccess = (payload: {
      id: number;
      type: string;
    }) => {
      setPending({ refId: payload.id, refType: payload.type });
    };

    return (
      <>
        <MatchingBankTransactionContent />

        {openReconcileMatchingTransaction && (
          <MatchingReconcileTransactionForm
            onSubmitSuccess={handleReconcileFormSubmitSuccess}
          />
        )}
        {!openReconcileMatchingTransaction && <MatchTransactionFooter />}
      </>
    );
  },
  withBanking(({ openReconcileMatchingTransaction }) => ({
    openReconcileMatchingTransaction,
  })),
);

function MatchingBankTransactionContent() {
  return (
    <Box className={styles.root}>
      <PerfectMatchingTransactions />
      <PossibleMatchingTransactions />
    </Box>
  );
}

/**
 * Renders the single perfect match, or a message if there is none.
 */
function PerfectMatchBankTransactionContent() {
  const match = useNearestAmountMatch();

  return (
    <Box className={styles.root}>
      {match ? (
        <Box style={{ padding: '12px 15px' }}>
          <MatchTransactionField
            label={
              <>
                {`${match.transsactionTypeFormatted} for `}
                <strong>{match.amountFormatted}</strong>
              </>
            }
            date={match.dateFormatted}
            documentNo={getMatchDocumentNo(match)}
            transactionId={match.referenceId}
            transactionType={match.referenceType}
            highlighted
          />
        </Box>
      ) : (
        <p className={styles.emptyMessage}>
          No transaction has the same amount as this bank transaction.
        </p>
      )}
    </Box>
  );
}

interface MatchItem {
  transsactionTypeFormatted: string;
  amountFormatted: string;
  dateFormatted: string;
  transactionNo?: string | null;
  referenceType: string;
  referenceId: number;
}

/**
 * Renders the perfect match transactions.
 */
function PerfectMatchingTransactions() {
  const { perfectMatches, perfectMatchesCount } = useMatchingTransactionBoot();
  const nearestMatch = useNearestAmountMatch();

  // Can't continue if the perfect matches is empty.
  if (isEmpty(perfectMatches)) {
    return null;
  }
  return (
    <>
      <Box className={styles.matchBar}>
        <Group spacing={6}>
          <h2 className={styles.matchBarTitle}>Perfect Matchines</h2>
          <Tag minimal round intent={Intent.SUCCESS}>
            {perfectMatchesCount}
          </Tag>
        </Group>
      </Box>

      <Stack spacing={9} style={{ padding: '12px 15px' }}>
        {perfectMatches.map((match: MatchItem, index: number) => (
          <MatchTransactionField
            key={index}
            label={`${match.transsactionTypeFormatted} for ${match.amountFormatted}`}
            date={match.dateFormatted}
            documentNo={getMatchDocumentNo(match)}
            transactionId={match.referenceId}
            transactionType={match.referenceType}
            highlighted={match === nearestMatch}
          />
        ))}
      </Stack>
    </>
  );
}

/**
 * Renders the possible match transactions.
 */
function PossibleMatchingTransactions() {
  const { possibleMatches } = useMatchingTransactionBoot();
  const nearestMatch = useNearestAmountMatch();

  // Can't continue if the possible matches is empty.
  if (isEmpty(possibleMatches)) {
    return null;
  }
  return (
    <>
      <Box className={styles.matchBar}>
        <Stack spacing={2}>
          <h2 className={styles.matchBarTitle}>Possible Matches</h2>
        </Stack>
      </Box>

      <Stack spacing={9} style={{ padding: '12px 15px' }}>
        {possibleMatches.map((match: MatchItem, index: number) => (
          <MatchTransactionField
            key={index}
            label={
              <>
                {`${match.transsactionTypeFormatted} for `}
                <strong>{match.amountFormatted}</strong>
              </>
            }
            date={match.dateFormatted}
            documentNo={getMatchDocumentNo(match)}
            transactionId={match.referenceId}
            transactionType={match.referenceType}
            highlighted={match === nearestMatch}
          />
        ))}
      </Stack>
    </>
  );
}

interface MatchTransactionFieldProps
  extends Omit<
    MatchTransactionCheckboxProps,
    'onChange' | 'active' | 'initialActive'
  > {
  transactionId: number;
  transactionType: string;
}

function MatchTransactionField({
  transactionId,
  transactionType,
  highlighted,
  ...props
}: MatchTransactionFieldProps) {
  const name = `matched.${transactionType}-${transactionId}`;

  return (
    // `FastField` ignores changes of non-Formik props, so the key re-mounts it
    // once the highlight state changes.
    <FastField key={`${name}-${!!highlighted}`} name={name}>
      {({ form, field: { value } }: FastFieldProps) => (
        <MatchTransactionCheckbox
          {...props}
          highlighted={highlighted}
          active={!!value}
          onChange={(state: boolean) => {
            form.setFieldValue(name, state);
          }}
        />
      )}
    </FastField>
  );
}

interface MatchTransctionFooterProps
  extends Pick<
    WithBankingActionsProps,
    'closeMatchingTransactionAside' | 'openReconcileMatchingTransaction'
  > {}

/**
 * Renders the match transactions footer.
 */
const MatchTransactionFooter = FF.pipe(
  ({
    closeMatchingTransactionAside,
    openReconcileMatchingTransaction,
  }: MatchTransctionFooterProps) => {
    const { submitForm, isSubmitting } =
      useFormikContext<MatchingTransactionFormValues>();
    const totalPending = useGetPendingAmountMatched();
    const showReconcileLink = useIsShowReconcileTransactionLink();
    const submitDisabled = totalPending !== 0;
    const isDarkMode = useIsDarkMode();

    const handleCancelBtnClick = () => {
      closeMatchingTransactionAside();
    };
    const handleSubmitBtnClick = () => {
      submitForm();
    };
    const handleReconcileTransaction = () => {
      openReconcileMatchingTransaction(totalPending);
    };

    return (
      <Box className={styles.footer}>
        <Box className={styles.footerTotal}>
          <Group position={'apart'}>
            {showReconcileLink && (
              <AnchorButton
                small
                minimal
                intent={Intent.PRIMARY}
                onClick={handleReconcileTransaction}
              >
                Add Reconcile Transaction +
              </AnchorButton>
            )}
            <Text
              style={{
                fontSize: 14,
                marginLeft: 'auto',
                color: isDarkMode ? 'var(--color-light-gray1)' : '#404854',
              }}
              tagName="span"
            >
              Pending{' '}
              <FormatNumber
                value={totalPending}
                currency={'USD'}
                noZero={false}
              />
            </Text>
          </Group>
        </Box>

        <Box className={styles.footerActions}>
          <Group spacing={10}>
            <Button
              intent={Intent.PRIMARY}
              style={{ minWidth: 85 }}
              onClick={handleSubmitBtnClick}
              loading={isSubmitting}
              disabled={submitDisabled}
            >
              Match
            </Button>

            <Button onClick={handleCancelBtnClick}>Cancel</Button>
          </Group>
        </Box>
      </Box>
    );
  },
  withBankingActions,
);

MatchTransactionFooter.displayName = 'MatchTransactionFooter';
