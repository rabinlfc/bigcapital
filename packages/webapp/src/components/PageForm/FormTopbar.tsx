// @ts-nocheck
import { Navbar } from '@blueprintjs/core';
import React from 'react';
import styled from 'styled-components';
import { NS } from '@/constants/classes';

/**
 * Form the topbar.
 * @param   {JSX.Element} children
 * @returns {JSX.Element}
 */
export function FormTopbar({
  className,
  children,
}: {
  className?: string;
  children?: React.ReactNode;
}) {
  return <FormTopBarRoot className={className}>{children}</FormTopBarRoot>;
}

const FormTopBarRoot = styled(Navbar)`
  --color-form-topbar-background: var(--color-surface);
  --color-form-topbar-border: var(--color-separator);
  --color-divider-color: var(--color-separator);

  .${NS}-dark & {
    --color-form-topbar-background: var(--color-dark-gray1);
    --color-form-topbar-border: rgba(255, 255, 255, 0.15);
    --color-divider-color: rgba(255, 255, 255, 0.25);
  }
  height: 35px;
  padding: 0 20px;

  &,
  .${NS}-dark & {
    border-bottom: 1px solid var(--color-form-topbar-border);
    background-color: var(--color-form-topbar-background);
    box-shadow: 0 0 0;
  }

  .${NS}-navbar-group {
    height: 35px;
  }
  .${NS}-navbar-divider {
    border-left-color: var(--color-divider-color);
  }
  .${NS}-skeleton {
    max-height: 10px;
  }
  .${NS}-button {
    &:hover {
      background: rgba(167, 182, 194, 0.12);
      color: var(--color-label);
    }
  }
`;

export const DetailsBarSkeletonBase = styled.div`
  letter-spacing: 10px;
  margin-right: 10px;
  margin-left: 10px;
  font-size: 8px;
  width: 140px;
  height: 10px;
`;
