import { Checkbox, Text } from '@blueprintjs/core';
import clsx from 'classnames';
import React from 'react';
import styles from './MatchTransactionCheckbox.module.scss';
import { Group, Stack } from '@/components';
import { useUncontrolled } from '@/hooks/useUncontrolled';

export interface MatchTransactionCheckboxProps {
  active?: boolean;
  initialActive?: boolean;
  onChange?: (state: boolean) => void;
  label: string | React.ReactNode;
  date: string;
  /** The document number, e.g. `Bill No: B-0001`. */
  documentNo?: string;
  /** Highlights the item with a green border. */
  highlighted?: boolean;
}

export function MatchTransactionCheckbox({
  active,
  initialActive,
  onChange,
  label,
  date,
  documentNo,
  highlighted,
}: MatchTransactionCheckboxProps) {
  const [_active, handleChange] = useUncontrolled<boolean>({
    value: active,
    initialValue: initialActive,
    finalValue: false,
    onChange,
  });

  const handleClick = () => {
    handleChange(!_active);
  };

  const handleCheckboxChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    handleChange(!event.target.checked);
  };

  return (
    <Group
      className={clsx(styles.root, {
        [styles.active]: _active,
        [styles.highlighted]: highlighted,
      })}
      position="apart"
      onClick={handleClick}
    >
      <Stack spacing={2}>
        <span className={styles.label}>{label}</span>
        <Text className={styles.date}>
          {documentNo && `${documentNo} · `}Date: {date}
        </Text>
      </Stack>

      <Checkbox
        checked={_active}
        className={styles.checkbox}
        onChange={handleCheckboxChange}
      />
    </Group>
  );
}
