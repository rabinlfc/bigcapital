import { css } from '@emotion/css';
import React from 'react';

const customerFormSectionTitleClass = css`
  font-size: 14px;
  color: var(--color-label-secondary);
  margin-bottom: 18px;
  margin-top: 10px;
`;

export function CustomerFormSectionTitle({
  children,
}: {
  children: React.ReactNode | string;
}) {
  return <h4 className={customerFormSectionTitleClass}>{children}</h4>;
}
