import { Spinner } from '@blueprintjs/core';
import { Button } from '@blueprintjs/core';
import { Form } from 'formik';
import styled from 'styled-components';
import { NS } from '@/constants/classes';

export function AuthenticationLoadingOverlay() {
  return (
    <AuthOverlayRoot>
      <Spinner size={50} />
    </AuthOverlayRoot>
  );
}

const AuthOverlayRoot = styled.div`
  --x-color-background: rgba(252, 253, 255, 0.5);

  .${NS}-dark & {
    --x-color-background: rgba(37, 42, 49, 0.6);
  }
  position: absolute;
  top: 0;
  left: 0;
  bottom: 0;
  right: 0;
  background: var(--x-color-background);
  display: flex;
  justify-content: center;
`;

export const AuthInsiderContent = styled.div`
  position: relative;
`;
export const AuthInsiderCard = styled.div<{ textAlign?: string }>`
  --x-color-background: var(--color-surface);
  --x-color-border: var(--color-separator);

  border: 1px solid var(--x-color-border);
  padding: 28px 26px;
  background: var(--x-color-background);
  border-radius: var(--radius-sheet);
  text-align: ${({ textAlign }) => textAlign || 'inherit'};
`;

export const AuthInsiderCopyright = styled.div`
  text-align: center;
  font-size: 12px;
  color: var(--color-label-secondary);
  margin-top: 1.2rem;

  .${NS}-icon-bigcapital {
    svg {
      path {
        fill: #a3a3a3;
      }
    }
  }
`;

export const AuthFooterLinks = styled.div`
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-left: 1.2rem;
  padding-right: 1.2rem;
  margin-top: 1rem;
`;

export const AuthFooterLink = styled.p`
  --x-color-text: var(--color-label-secondary);

  .${NS}-dark & {
    --x-color-text: rgba(255, 255, 255, 0.75);
  }
  color: var(--x-color-text);
  margin: 0;
`;

export const AuthForm = styled(Form)`
  .${NS}-input-group input.${NS}-input {
    font-size: 22px;
  }
`;

export const AuthSubmitButton = styled(Button)`
  margin-top: 20px;

  &.${NS}-intent-primary {
    // background-color: #0052cc;

    &:disabled,
    &.${NS}-disabled {
      // background-color: rgba(0, 82, 204, 0.4);
    }
  }
`;

export const AuthDivider = styled.div`
  display: flex;
  align-items: center;
  gap: 10px;
  color: var(--color-label-secondary);
  font-size: 12px;

  &::before,
  &::after {
    content: '';
    flex: 1;
    height: 1px;
    background: rgba(0, 0, 0, 0.12);
  }

  .${NS}-dark & {
    color: rgba(255, 255, 255, 0.55);

    &::before,
    &::after {
      background: rgba(255, 255, 255, 0.15);
    }
  }
`;
