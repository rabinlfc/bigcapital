import { Module } from '@nestjs/common';
import { MatchedBankTransaction } from './models/MatchedBankTransaction';
import { RegisterTenancyModel } from '../Tenancy/TenancyModels/Tenancy.module';
import { BankingMatchingApplication } from './BankingMatchingApplication';
import { GetMatchedTransactions } from './queries/GetMatchedTransactions.service';
import { GetPerfectMatchedTransactions } from './queries/GetPerfectMatchedTransactions.service';
import { UnmatchMatchedBankTransaction } from './commands/UnmatchMatchedTransaction.service';
import { GetMatchedTransactionsByBills } from './queries/GetMatchedTransactionsByBills.service';
import { GetMatchedTransactionsByCashflow } from './queries/GetMatchedTransactionsByCashflow';
import { GetMatchedTransactionsByExpenses } from './queries/GetMatchedTransactionsByExpenses';
import { GetMatchedTransactionsByInvoices } from './queries/GetMatchedTransactionsByInvoices.service';
import { GetMatchedTransactionsByVendorCredits } from './queries/GetMatchedTransactionsByVendorCredits.service';
import { GetMatchedTransactionsByCreditNotes } from './queries/GetMatchedTransactionsByCreditNotes.service';
import { ValidateMatchingOnRefundCreditNoteDeleteSubscriber } from './events/ValidateMatchingOnRefundCreditNoteDelete';
import { ValidateMatchingOnRefundVendorCreditDeleteSubscriber } from './events/ValidateMatchingOnRefundVendorCreditDelete';
import { DeleteMatchCreatedTransactionsOnUnmatch } from './events/DeleteMatchCreatedTransactionsOnUnmatch';
import { ValidateMatchingOnExpenseDeleteSubscriber } from './events/ValidateMatchingOnExpenseDelete';
import { ValidateMatchingOnPaymentReceivedDeleteSubscriber } from './events/ValidateMatchingOnPaymentReceivedDelete';
import { DecrementUncategorizedTransactionOnMatchingSubscriber } from './events/DecrementUncategorizedTransactionsOnMatch';
import { ValidateMatchingOnPaymentMadeDeleteSubscriber } from './events/ValidateMatchingOnPaymentMadeDelete';
import { ValidateMatchingOnManualJournalDeleteSubscriber } from './events/ValidateMatchingOnManualJournalDelete';
import { ValidateMatchingOnCashflowDeleteSubscriber } from './events/ValidateMatchingOnCashflowDelete';
import { BillPaymentsModule } from '../BillPayments/BillPayments.module';
import { BankingTransactionsModule } from '../BankingTransactions/BankingTransactions.module';
import { PaymentsReceivedModule } from '../PaymentReceived/PaymentsReceived.module';
import { VendorCreditsRefundModule } from '../VendorCreditsRefund/VendorCreditsRefund.module';
import { CreditNoteRefundsModule } from '../CreditNoteRefunds/CreditNoteRefunds.module';
import { MatchBankTransactions } from './commands/MatchTransactions';
import { MatchTransactionsTypes } from './commands/MatchTransactionsTypes';
import { GetMatchedTransactionsByManualJournals } from './queries/GetMatchedTransactionsByManualJournals.service';
import { ValidateTransactionMatched } from './commands/ValidateTransactionsMatched.service';
import { BankingMatchingController } from './BankingMatching.controller';

const models = [RegisterTenancyModel(MatchedBankTransaction)];

@Module({
  controllers: [BankingMatchingController],
  imports: [
    ...models,
    BillPaymentsModule,
    BankingTransactionsModule,
    PaymentsReceivedModule,
    VendorCreditsRefundModule,
    CreditNoteRefundsModule,
  ],
  providers: [
    ValidateTransactionMatched,
    MatchBankTransactions,
    MatchTransactionsTypes,
    GetMatchedTransactionsByBills,
    GetMatchedTransactionsByCashflow,
    GetMatchedTransactionsByExpenses,
    GetMatchedTransactionsByInvoices,
    GetMatchedTransactionsByManualJournals,
    GetMatchedTransactionsByVendorCredits,
    GetMatchedTransactionsByCreditNotes,
    BankingMatchingApplication,
    GetMatchedTransactions,
    GetPerfectMatchedTransactions,
    UnmatchMatchedBankTransaction,
    ValidateMatchingOnExpenseDeleteSubscriber,
    ValidateMatchingOnPaymentReceivedDeleteSubscriber,
    DecrementUncategorizedTransactionOnMatchingSubscriber,
    ValidateMatchingOnPaymentMadeDeleteSubscriber,
    ValidateMatchingOnManualJournalDeleteSubscriber,
    ValidateMatchingOnCashflowDeleteSubscriber,
    ValidateMatchingOnRefundVendorCreditDeleteSubscriber,
    ValidateMatchingOnRefundCreditNoteDeleteSubscriber,
    DeleteMatchCreatedTransactionsOnUnmatch,
  ],
  exports: [...models],
})
export class BankingMatchingModule {}
