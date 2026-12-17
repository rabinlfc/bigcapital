import React from 'react';
import styled from 'styled-components';
import { getAmountSign, AmountSign } from '@/utils/amountSign';

interface SignedAmountProps {
  /** The number or formatted amount whose sign picks the color. */
  value: unknown;
  /** What to show; defaults to `value`. */
  children?: React.ReactNode;
  className?: string;
}

/**
 * Shows an amount in bold red when negative and bold green when positive.
 */
export function SignedAmount({
  value,
  children,
  className,
}: SignedAmountProps) {
  return (
    <SignedAmountText $sign={getAmountSign(value)} className={className}>
      {children ?? (value as React.ReactNode)}
    </SignedAmountText>
  );
}

const SignedAmountText = styled.span<{ $sign: AmountSign }>`
  font-weight: ${({ $sign }) => ($sign ? 600 : 'inherit')};
  color: ${({ $sign }) =>
    $sign === 'negative'
      ? 'var(--color-red-500)'
      : $sign === 'positive'
        ? 'var(--color-green-500)'
        : 'inherit'};
`;
