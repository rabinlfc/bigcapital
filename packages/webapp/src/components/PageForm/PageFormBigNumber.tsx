// @ts-nocheck
import clsx from 'classnames';
import React from 'react';
import { CLASSES } from '@/constants/classes';
import styles from '@/style/components/BigAmount.module.scss';

interface PageFormBigNumberProps {
  label: string;
  amount: string | number;
  intent?: 'success' | 'danger';
  /** Shown below the amount. */
  children?: React.ReactNode;
}
export function PageFormBigNumber({
  label,
  amount,
  intent,
  children,
}: PageFormBigNumberProps) {
  return (
    <div className={clsx(CLASSES.PAGE_FORM_HEADER_BIG_NUMBERS)}>
      <div className={clsx(styles.root)}>
        <span className={clsx(styles.label)}>{label}</span>
        <h1 className={clsx(styles.number, intent && styles[intent])}>
          {amount}
        </h1>
        {children && <div className={styles.details}>{children}</div>}
      </div>
    </div>
  );
}
