import { z } from 'zod';

export type DocumentTransactionType = 'Bill' | 'SaleInvoice';

/**
 * What the model reads from the document. Every field is nullable instead of
 * optional, the structured outputs of OpenAI require all of them.
 */
export const extractedDocumentSchema = z.object({
  contactName: z
    .string()
    .nullable()
    .describe('Business or person name of the other party.'),
  contactEmail: z.string().nullable(),
  documentNumber: z
    .string()
    .nullable()
    .describe('The bill or invoice number, exactly as printed.'),
  referenceNumber: z
    .string()
    .nullable()
    .describe(
      'Purchase order, account, case or job number. Null if there is none; never repeat the document number.',
    ),
  issueDate: z.string().nullable().describe('YYYY-MM-DD'),
  dueDate: z
    .string()
    .nullable()
    .describe('YYYY-MM-DD, only if it is printed on the document.'),
  paymentTermsDays: z
    .number()
    .nullable()
    .describe('Days until due, e.g. 30 for "Net 30", 0 for "Due on receipt".'),
  currencyCode: z.string().nullable().describe('ISO 4217 code.'),
  summary: z
    .string()
    .nullable()
    .describe('What the document charges for, in a few words.'),
  subtotal: z.number().nullable().describe('Total before taxes.'),
  total: z.number().nullable().describe('Grand total of this document.'),
  lines: z.array(
    z.object({
      description: z.string(),
      quantity: z.number().nullable(),
      rate: z.number().nullable().describe('Unit price before taxes.'),
      amount: z.number().nullable().describe('Line total before taxes.'),
      accountId: z
        .number()
        .nullable()
        .describe('Id of the best fitting account of the given list.'),
    }),
  ),
});

export type ExtractedDocument = z.infer<typeof extractedDocumentSchema>;

export interface ContactCandidate {
  id: number;
  displayName?: string | null;
  companyName?: string | null;
  email?: string | null;
}

/** An entry of a previous transaction of the contact, the newest first. */
export interface AccountHistoryEntry {
  description: string | null;
  accountId: number;
}

export interface DocumentPrefillLine {
  description: string;
  quantity: number;
  rate: number;
  accountId: number | null;
}

/** Values to fill the new transaction form with. */
export interface DocumentPrefill {
  contactId: number | null;
  contactName: string | null;
  documentNumber: string | null;
  referenceNumber: string | null;
  issueDate: string | null;
  dueDate: string | null;
  currencyCode: string | null;
  total: number | null;
  lines: DocumentPrefillLine[];
}
