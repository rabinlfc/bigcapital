import { ServiceError } from '@/modules/Items/ServiceError';
import { ValidateTransactionMatched } from '../commands/ValidateTransactionsMatched.service';
import { ERRORS } from '../types';
import { ValidateMatchingOnRefundVendorCreditDeleteSubscriber } from './ValidateMatchingOnRefundVendorCreditDelete';

describe('ValidateMatchingOnRefundVendorCreditDeleteSubscriber', () => {
  const trx = { id: 'trx' } as any;
  const links = [{ referenceType: 'RefundVendorCredit', referenceId: 7 }];
  const query = jest.fn(() => ({
    findOne: jest.fn(async ({ referenceType, referenceId }) =>
      links.find(
        (l) =>
          l.referenceType === referenceType && l.referenceId === referenceId,
      ),
    ),
  }));
  const subscriber = new ValidateMatchingOnRefundVendorCreditDeleteSubscriber(
    new ValidateTransactionMatched((() => ({ query })) as any),
  );

  it('rejects deleting a refund matched with a bank transaction', async () => {
    const deleting = subscriber.validateMatchingOnRefundDeleting({
      refundCreditId: 7,
      oldRefundCredit: {} as any,
      trx,
    });
    await expect(deleting).rejects.toBeInstanceOf(ServiceError);
    await expect(deleting).rejects.toMatchObject({
      errorType: ERRORS.CANNOT_DELETE_TRANSACTION_MATCHED,
    });
    expect(query).toHaveBeenCalledWith(trx);
  });

  it('allows deleting a refund that is not matched', async () => {
    await expect(
      subscriber.validateMatchingOnRefundDeleting({
        refundCreditId: 8,
        oldRefundCredit: {} as any,
        trx,
      }),
    ).resolves.toBeUndefined();
  });
});
