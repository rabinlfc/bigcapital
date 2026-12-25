import { withFormData } from '@bigcapital/sdk-ts';
import { useCallback } from 'react';
import { useApiFetcher } from '../../useRequest';

const MAX_TEXT_LENGTH = 500;

/** The AI endpoints aren't in the OpenAPI spec, so the path isn't typed. */
interface UntypedFetcher {
  path: (path: string) => {
    method: (method: 'post') => {
      create: () => (
        payload: Record<string, never>,
        init: RequestInit,
      ) => Promise<{ data: { isInvoice: boolean } }>;
    };
  };
}

/**
 * Asks the local AI of the server whether the file is an invoice. The server
 * doesn't save the file.
 */
export function useClassifyInvoice() {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useCallback(
    async (
      file: File,
      { name, subject }: { name: string; subject: string },
      signal?: AbortSignal,
    ): Promise<boolean> => {
      const formData = new FormData();
      formData.append('name', name.slice(0, MAX_TEXT_LENGTH));
      formData.append('subject', subject.slice(0, MAX_TEXT_LENGTH));
      formData.append('file', file);

      const { data } = await (fetcher as unknown as UntypedFetcher)
        .path('/api/ai/invoice-classifications')
        .method('post')
        .create()({}, withFormData(formData, { signal }));

      return data.isInvoice;
    },
    [fetcher],
  );
}
