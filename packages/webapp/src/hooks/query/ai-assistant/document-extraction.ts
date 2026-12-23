import { rawRequest } from '@bigcapital/sdk-ts';
import { useQuery } from '@tanstack/react-query';
import { useApiFetcher } from '../../useRequest';
import { aiAssistantKeys } from './query-keys';

export type DocumentExtractionType = 'bill' | 'invoice';

export interface DocumentPrefillLine {
  description: string;
  quantity: number;
  rate: number;
  accountId: number | null;
}

/** The values read from a document, null for what couldn't be read. */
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

/**
 * Reads the values of a new bill or invoice from an uploaded document.
 */
export function useDocumentExtraction(
  type: DocumentExtractionType,
  documentKey: string | undefined,
) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useQuery({
    queryKey: aiAssistantKeys.documentExtraction(type, documentKey ?? ''),
    queryFn: () =>
      rawRequest<DocumentPrefill>(
        fetcher,
        'POST',
        `/api/ai/document-extractions/${type}`,
        { documentKey },
      ),
    enabled: !!documentKey,
    // Each request is billed by the AI provider, so it never runs by itself
    // again. The contacts may change before the form is opened again.
    staleTime: Infinity,
    gcTime: 0,
    retry: false,
  });
}
