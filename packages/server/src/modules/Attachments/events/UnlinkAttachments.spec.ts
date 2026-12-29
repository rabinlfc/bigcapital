import { Test, type TestingModule } from '@nestjs/testing';
import { EventEmitter2, EventEmitterModule } from '@nestjs/event-emitter';
import { events } from '@/common/events/events';
import { LinkAttachment } from '../LinkAttachment';
import { UnlinkAttachment } from '../UnlinkAttachment';
import { ValidateAttachments } from '../ValidateAttachments';
import { AttachmentsOnBills } from './AttachmentsOnBills';
import { AttachmentsOnCreditNote } from './AttachmentsOnCreditNote';
import { AttachmentsOnExpenses } from './AttachmentsOnExpenses';
import { AttachmentsOnManualJournals } from './AttachmentsOnManualJournals';
import { AttachmentsOnBillPayments } from './AttachmentsOnPaymentsMade';
import { AttachmentsOnPaymentsReceived } from './AttachmentsOnPaymentsReceived';
import { AttachmentsOnSaleEstimates } from './AttachmentsOnSaleEstimates';
import { AttachmentsOnSaleInvoiceCreated } from './AttachmentsOnSaleInvoice';
import { AttachmentsOnSaleReceipt } from './AttachmentsOnSaleReceipts';
import { AttachmentsOnVendorCredits } from './AttachmentsOnVendorCredits';

/** Each record type with its events and the subscriber that handles its files. */
const cases = [
  ['Bill', events.bill, AttachmentsOnBills],
  ['BillPayment', events.billPayment, AttachmentsOnBillPayments],
  ['CreditNote', events.creditNote, AttachmentsOnCreditNote],
  ['Expense', events.expenses, AttachmentsOnExpenses],
  ['ManualJournal', events.manualJournals, AttachmentsOnManualJournals],
  ['PaymentReceived', events.paymentReceive, AttachmentsOnPaymentsReceived],
  ['SaleEstimate', events.saleEstimate, AttachmentsOnSaleEstimates],
  ['SaleInvoice', events.saleInvoice, AttachmentsOnSaleInvoiceCreated],
  ['SaleReceipt', events.saleReceipt, AttachmentsOnSaleReceipt],
  ['VendorCredit', events.vendorCredit, AttachmentsOnVendorCredits],
] as const;

const trx = {};

/** Stands in for every record and DTO, whatever the event calls them. */
const payload = new Proxy(
  { trx },
  {
    get: (target, name) =>
      name === 'trx' ? target.trx : { id: 7, attachments: [{ key: 'a' }] },
  },
);

describe('attachments of edited and deleted records', () => {
  let moduleRef: TestingModule;
  let emitter: EventEmitter2;
  const unlinker = {
    unlinkUnpresentedKeys: jest.fn(),
    unlinkAllModelKeys: jest.fn(),
  };

  beforeEach(async () => {
    jest.resetAllMocks();
    moduleRef = await Test.createTestingModule({
      imports: [EventEmitterModule.forRoot()],
      providers: [
        ...cases.map(([, , subscriber]) => subscriber),
        { provide: UnlinkAttachment, useValue: unlinker },
        { provide: LinkAttachment, useValue: { bulkLink: jest.fn() } },
        { provide: ValidateAttachments, useValue: {} },
      ],
    }).compile();
    await moduleRef.init();
    emitter = moduleRef.get(EventEmitter2);
  });

  afterEach(() => moduleRef.close());

  it.each(cases)('unlinks only files of the %s', async (modelRef, event) => {
    await emitter.emitAsync(event.onEdited, payload);
    expect(unlinker.unlinkUnpresentedKeys.mock.calls).toEqual([
      [['a'], modelRef, 7, trx],
    ]);

    await emitter.emitAsync(event.onDeleting, payload);
    expect(unlinker.unlinkAllModelKeys.mock.calls).toEqual([
      [modelRef, 7, trx],
    ]);
  });

  it.each(cases)(
    'fails the change of the %s when its files cannot be unlinked',
    async (_modelRef, event) => {
      unlinker.unlinkUnpresentedKeys.mockRejectedValue(new Error('edit'));
      unlinker.unlinkAllModelKeys.mockRejectedValue(new Error('delete'));

      await expect(emitter.emitAsync(event.onEdited, payload)).rejects.toThrow(
        'edit',
      );
      await expect(
        emitter.emitAsync(event.onDeleting, payload),
      ).rejects.toThrow('delete');
    },
  );
});
