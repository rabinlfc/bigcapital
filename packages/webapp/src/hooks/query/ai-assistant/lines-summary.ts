import { rawRequest } from '@bigcapital/sdk-ts';
import { useMutation } from '@tanstack/react-query';
import { useApiFetcher } from '../../useRequest';

/**
 * Summarizes the descriptions of the bill lines to one description.
 */
export function useSummarizeLines() {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useMutation({
    mutationFn: async (descriptions: string[]) => {
      const { description } = await rawRequest<{ description: string }>(
        fetcher,
        'POST',
        '/api/ai/lines-summary',
        { descriptions },
      );
      return description;
    },
  });
}
