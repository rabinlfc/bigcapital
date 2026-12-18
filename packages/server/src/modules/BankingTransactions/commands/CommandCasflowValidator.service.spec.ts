import { ACCOUNT_TYPE } from '@/constants/accounts';
import { Account } from '@/modules/Accounts/models/Account.model';
import { CASHFLOW_TRANSACTION_TYPE, ERRORS } from '../constants';
import { CommandBankTransactionValidator } from './CommandCasflowValidator.service';

describe('CommandBankTransactionValidator.validateCreditAccountWithCashflowType', () => {
  const validator = new CommandBankTransactionValidator();
  const validate = (accountType: string, type: CASHFLOW_TRANSACTION_TYPE) =>
    validator.validateCreditAccountWithCashflowType(
      Object.assign(new Account(), { accountType }),
      type,
    );

  it.each([
    ACCOUNT_TYPE.CASH,
    ACCOUNT_TYPE.BANK,
    ACCOUNT_TYPE.CREDIT_CARD,
    ACCOUNT_TYPE.OTHER_CURRENT_ASSET,
  ])('accepts a transfer to a %s account', (accountType) => {
    expect(() =>
      validate(accountType, CASHFLOW_TRANSACTION_TYPE.TRANSFER_TO_ACCOUNT),
    ).not.toThrow();
  });

  it('rejects a transfer to an unsupported account type', () => {
    expect(() =>
      validate(
        ACCOUNT_TYPE.FIXED_ASSET,
        CASHFLOW_TRANSACTION_TYPE.TRANSFER_TO_ACCOUNT,
      ),
    ).toThrow(
      expect.objectContaining({
        errorType: ERRORS.CREDIT_ACCOUNTS_HAS_INVALID_TYPE,
      }),
    );
  });

  it('keeps transfers from other current assets unsupported', () => {
    expect(() =>
      validate(
        ACCOUNT_TYPE.OTHER_CURRENT_ASSET,
        CASHFLOW_TRANSACTION_TYPE.TRANSFER_FROM_ACCOUNT,
      ),
    ).toThrow(
      expect.objectContaining({
        errorType: ERRORS.CREDIT_ACCOUNTS_HAS_INVALID_TYPE,
      }),
    );
  });
});
