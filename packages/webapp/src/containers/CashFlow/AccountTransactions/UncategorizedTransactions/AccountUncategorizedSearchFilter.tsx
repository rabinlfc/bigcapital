import {
  Button,
  Classes,
  FormGroup,
  InputGroup,
  Intent,
  NumericInput,
  Popover,
  Position,
} from '@blueprintjs/core';
import { FunnelIcon } from '@blueprintjs/icons/next';
import * as FF from 'fp-ts/function';
import { useEffect, useRef, useState } from 'react';
import { withBanking } from '../../withBanking';
import { withBankingActions } from '../../withBankingActions';
import type { WithBankingProps } from '../../withBanking';
import type { WithBankingActionsProps } from '../../withBankingActions';
import { Box, Group, Stack } from '@/components';

const DESCRIPTION_DEBOUNCE_MS = 400;

interface FilterControlProps
  extends Pick<WithBankingProps, 'uncategorizedTransactionsFilter'>,
    Pick<WithBankingActionsProps, 'setUncategorizedTransactionsFilter'> {}

/**
 * Description search input of the bank transactions filter bar.
 * Filters with a case-insensitive "contains" match, debounced while typing.
 */
function AccountUncategorizedDescriptionFilterRoot({
  uncategorizedTransactionsFilter,
  setUncategorizedTransactionsFilter,
}: FilterControlProps) {
  const appliedDescription = uncategorizedTransactionsFilter?.description ?? '';
  const [value, setValue] = useState<string>(appliedDescription);

  // Keep the latest filter in a ref so the debounced update merges into the
  // current filter instead of the one captured when typing started.
  const filterRef = useRef(uncategorizedTransactionsFilter);
  filterRef.current = uncategorizedTransactionsFilter;

  // Sync the input when the filter is changed or reset elsewhere.
  useEffect(() => {
    setValue(appliedDescription);
  }, [appliedDescription]);

  useEffect(() => {
    const trimmed = value.trim();
    if (trimmed === appliedDescription) return;

    const timer = setTimeout(() => {
      setUncategorizedTransactionsFilter({
        ...filterRef.current,
        description: trimmed || undefined,
      });
    }, DESCRIPTION_DEBOUNCE_MS);

    return () => clearTimeout(timer);
  }, [value, appliedDescription, setUncategorizedTransactionsFilter]);

  return (
    <InputGroup
      small
      type="search"
      leftIcon="search"
      placeholder="Search description"
      aria-label="Search by description"
      value={value}
      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
        setValue(e.target.value)
      }
      style={{ width: 200 }}
    />
  );
}

export const AccountUncategorizedDescriptionFilter = FF.pipe(
  AccountUncategorizedDescriptionFilterRoot,
  withBanking(({ uncategorizedTransactionsFilter }) => ({
    uncategorizedTransactionsFilter,
  })),
  withBankingActions,
);

const toAmount = (value: string): number | undefined => {
  const parsed = parseFloat(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : undefined;
};

const formatAmountLabel = (min?: number, max?: number): string => {
  if (min != null && max != null) {
    return min === max ? `Amount: ${min}` : `Amount: ${min} – ${max}`;
  }
  if (min != null) return `Amount: ≥ ${min}`;
  if (max != null) return `Amount: ≤ ${max}`;
  return 'Amount Filter';
};

/**
 * Amount range filter of the bank transactions filter bar.
 * Compares against the absolute amount, so deposits and withdrawals match alike.
 */
function AccountUncategorizedAmountFilterRoot({
  uncategorizedTransactionsFilter,
  setUncategorizedTransactionsFilter,
}: FilterControlProps) {
  const appliedMin = uncategorizedTransactionsFilter?.minAmount;
  const appliedMax = uncategorizedTransactionsFilter?.maxAmount;

  const [isOpen, setIsOpen] = useState<boolean>(false);
  const [minAmount, setMinAmount] = useState<string>('');
  const [maxAmount, setMaxAmount] = useState<string>('');

  const handleOpen = () => {
    setMinAmount(appliedMin != null ? String(appliedMin) : '');
    setMaxAmount(appliedMax != null ? String(appliedMax) : '');
    setIsOpen(true);
  };

  const min = toAmount(minAmount);
  const max = toAmount(maxAmount);
  const isRangeInvalid = min != null && max != null && min > max;

  const applyFilter = (nextMin?: number, nextMax?: number) => {
    setUncategorizedTransactionsFilter({
      ...uncategorizedTransactionsFilter,
      minAmount: nextMin,
      maxAmount: nextMax,
    });
    setIsOpen(false);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (isRangeInvalid) return;
    applyFilter(min, max);
  };

  return (
    <Popover
      content={
        <Box style={{ padding: 18, width: 300 }}>
          <form onSubmit={handleSubmit}>
            <Stack spacing={15}>
              <Group spacing={10}>
                <FormGroup
                  label="Min Amount"
                  style={{ marginBottom: 0, flex: 1 }}
                >
                  <NumericInput
                    fill
                    autoFocus
                    min={0}
                    buttonPosition="none"
                    placeholder="0.00"
                    value={minAmount}
                    onValueChange={(_: number, str: string) =>
                      setMinAmount(str)
                    }
                  />
                </FormGroup>
                <FormGroup
                  label="Max Amount"
                  style={{ marginBottom: 0, flex: 1 }}
                  intent={isRangeInvalid ? Intent.DANGER : Intent.NONE}
                  helperText={isRangeInvalid ? 'Must be ≥ min amount' : null}
                >
                  <NumericInput
                    fill
                    min={0}
                    buttonPosition="none"
                    placeholder="0.00"
                    intent={isRangeInvalid ? Intent.DANGER : Intent.NONE}
                    value={maxAmount}
                    onValueChange={(_: number, str: string) =>
                      setMaxAmount(str)
                    }
                  />
                </FormGroup>
              </Group>
              <Group spacing={10}>
                <Button
                  small
                  type="submit"
                  intent={Intent.PRIMARY}
                  disabled={isRangeInvalid}
                  style={{ minWidth: 75 }}
                >
                  Filter
                </Button>
                <Button
                  small
                  minimal
                  intent={Intent.DANGER}
                  onClick={() => applyFilter(undefined, undefined)}
                >
                  Clear
                </Button>
              </Group>
            </Stack>
          </form>
        </Box>
      }
      position={Position.RIGHT}
      popoverClassName={Classes.POPOVER_CONTENT}
      isOpen={isOpen}
      onClose={() => setIsOpen(false)}
    >
      <Button
        size="small"
        intent={appliedMin != null || appliedMax != null ? 'primary' : 'none'}
        variant="outlined"
        icon={<FunnelIcon />}
        onClick={() => (isOpen ? setIsOpen(false) : handleOpen())}
      >
        {formatAmountLabel(appliedMin, appliedMax)}
      </Button>
    </Popover>
  );
}

export const AccountUncategorizedAmountFilter = FF.pipe(
  AccountUncategorizedAmountFilterRoot,
  withBanking(({ uncategorizedTransactionsFilter }) => ({
    uncategorizedTransactionsFilter,
  })),
  withBankingActions,
);
