import {
  deleteAttachment,
  fetchAttachmentBlob,
  fetchAttachmentLinks,
  fetchAttachmentPresignedUrl,
  fetchAttachments,
  fetchAttachmentTotal,
  fetchAttachmentUploadLimits,
  fetchDocuments,
  linkAttachment,
  uploadAttachment,
} from '@bigcapital/sdk-ts';
import {
  keepPreviousData,
  useMutation,
  useQuery,
  useQueryClient,
  type UseMutationOptions,
} from '@tanstack/react-query';
import { chunk } from 'lodash';
import { useAuthOrganizationId } from '../../state/authentication';
import { downloadFile } from '../../useDownloadFile';
import { useApiFetcher } from '../../useRequest';
import { BillsQueryKeys } from '../bills/query-keys';
import { InvoicesQueryKeys } from '../invoices/query-keys';
import { attachmentsKeys } from './query-keys';
import type { GetDocumentsQuery, LinkAttachmentBody } from '@bigcapital/sdk-ts';

type UploadAttachmentResponse = Awaited<ReturnType<typeof uploadAttachment>>;

/**
 * Read a page of document metadata without downloading the underlying files.
 */
export function useAttachments(page: number, pageSize: number) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });
  const lists = attachmentsKeys.lists(useAuthOrganizationId());
  return useQuery({
    queryKey: [...lists, page, pageSize],
    /**
     * Request the latest upload dates and linked record types.
     */
    queryFn: () => fetchAttachments(fetcher, { page, pageSize }),
    refetchOnMount: 'always',
    retry: false,
  });
}

/**
 * Cancel in-flight previews on close and release the file from memory.
 */
export function useAttachmentBlob(key: string) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });
  return useQuery({
    queryKey: attachmentsKeys.file(useAuthOrganizationId(), key),
    /**
     * Fetch the original file with the current workspace credentials.
     */
    queryFn: ({ signal }) => fetchAttachmentBlob(fetcher, key, signal),
    gcTime: 0,
    staleTime: Infinity,
    retry: false,
  });
}

/**
 * Load only the linked transactions the current user can view while the preview is open.
 */
export function useAttachmentLinks(key: string) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });
  return useQuery({
    queryKey: attachmentsKeys.links(useAuthOrganizationId(), key),
    /**
     * Cancel the reference lookup when the user closes the preview.
     */
    queryFn: ({ signal }) => fetchAttachmentLinks(fetcher, key, signal),
    gcTime: 0,
    retry: false,
  });
}

/**
 * Read the total printed on a file, which never changes once uploaded.
 */
export function useAttachmentTotal(key: string) {
  const fetcher = useApiFetcher({
    enableCamelCaseTransform: true,
    suppressServerErrorToast: true,
  });
  return useQuery({
    queryKey: attachmentsKeys.total(useAuthOrganizationId(), key),
    /**
     * Stop waiting for the reading when its banner is closed.
     */
    queryFn: ({ signal }) => fetchAttachmentTotal(fetcher, key, signal),
    staleTime: Infinity,
    retry: false,
  });
}

function toFormData(values: FormData | Record<string, unknown>): FormData {
  if (values instanceof FormData) {
    return values;
  }
  const formData = new FormData();
  const record = values as Record<string, unknown>;
  if (record.file instanceof File) {
    formData.append('file', record.file);
  }
  return formData;
}

export function useUploadAttachments(
  props?: UseMutationOptions<
    UploadAttachmentResponse,
    Error,
    FormData | Record<string, unknown>
  >,
) {
  const fetcher = useApiFetcher();
  const queryClient = useQueryClient();
  return useMutation({
    ...props,
    mutationFn: (values) => uploadAttachment(fetcher, toFormData(values)),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: attachmentsKeys.documents() });
      return props?.onSuccess?.(...args);
    },
  });
}

/**
 * Retrieves the uploaded documents list with the pagination meta.
 */
export function useDocuments(query?: GetDocumentsQuery) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useQuery({
    queryKey: attachmentsKeys.documentsList(query),
    queryFn: () => fetchDocuments(fetcher, query),
    placeholderData: keepPreviousData,
    // The attached transactions change from the other pages.
    staleTime: 0,
  });
}

/**
 * Retrieves the attachments upload limits of the server's file storage.
 */
export function useAttachmentUploadLimits() {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });

  return useQuery({
    queryKey: attachmentsKeys.uploadLimits(),
    queryFn: () => fetchAttachmentUploadLimits(fetcher),
    // The limits only change with the server configuration.
    staleTime: Infinity,
  });
}

/** Queries that show the attachments of the bills and invoices. */
const ATTACHMENT_OWNERS_KEYS = [
  BillsQueryKeys.BILLS,
  BillsQueryKeys.BILL,
  InvoicesQueryKeys.SALE_INVOICES,
  InvoicesQueryKeys.SALE_INVOICE,
];

/**
 * Attaches an uploaded document to an existing bill or invoice.
 */
export function useLinkAttachment(
  props?: UseMutationOptions<
    void,
    Error,
    LinkAttachmentBody & { documentKey: string }
  >,
) {
  const fetcher = useApiFetcher();
  const queryClient = useQueryClient();
  return useMutation({
    ...props,
    mutationFn: ({ documentKey, ...target }) =>
      linkAttachment(fetcher, documentKey, target),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: attachmentsKeys.documents() });
      ATTACHMENT_OWNERS_KEYS.forEach((key) => {
        queryClient.invalidateQueries({ queryKey: [key] });
      });
      return props?.onSuccess?.(...args);
    },
  });
}

export function useDeleteAttachment(
  props?: UseMutationOptions<void, Error, string>,
) {
  const fetcher = useApiFetcher();
  const queryClient = useQueryClient();
  return useMutation({
    ...props,
    mutationFn: (key: string) => deleteAttachment(fetcher, key),
    onSuccess: (...args) => {
      queryClient.invalidateQueries({ queryKey: attachmentsKeys.documents() });
      return props?.onSuccess?.(...args);
    },
  });
}

/**
 * Delete each stored file independently, then refresh the list and affected transactions once.
 */
export function useBulkDeleteAttachments() {
  const fetcher = useApiFetcher();
  const client = useQueryClient();
  const queryKey = attachmentsKeys.lists(useAuthOrganizationId());
  return useMutation({
    retry: false,
    /**
     * Limit concurrent storage requests and record which deletes the server confirmed.
     */
    async mutationFn(keys: string[]) {
      const deleted = new Set<string>();
      for (const batch of chunk(keys, 5)) {
        const results = await Promise.allSettled(
          batch.map(
            /**
             * Use the complete tenant-prefixed key through the existing attachment endpoint.
             */
            (key) => deleteAttachment(fetcher, key),
          ),
        );
        for (const [index, result] of results.entries()) {
          if (result.status === 'fulfilled') deleted.add(batch[index]);
        }
      }
      return deleted;
    },
    /**
     * A linked transaction can still have the old attachment list in its detail cache.
     */
    async onSuccess(deleted) {
      await client.invalidateQueries({ queryKey });
      if (!deleted.size) return;
      await client.invalidateQueries({
        /**
         * Refresh only records that contain a successfully deleted attachment.
         */
        predicate({ state: { data } }) {
          if (!data || typeof data !== 'object' || !('attachments' in data)) {
            return false;
          }
          return (
            Array.isArray(data.attachments) &&
            data.attachments.some(
              /**
               * Match the document key across all linked record types.
               */
              (attachment) => deleted.has(attachment?.key),
            )
          );
        },
      });
    },
  });
}

/**
 * Downloads an attachment through the API. The object storage may only be
 * reachable by the server, so the browser can't rely on its presigned URLs.
 */
export function useDownloadAttachment(
  props?: UseMutationOptions<void, Error, { key: string; filename: string }>,
) {
  const fetcher = useApiFetcher();
  return useMutation({
    ...props,
    mutationFn: async ({ key, filename }) => {
      downloadFile(await fetchAttachmentBlob(fetcher, key), filename);
    },
  });
}

/**
 * Retrieves a presigned url of the given attachment key.
 * With `inline`, PDFs and images open in the browser instead of downloading.
 * Presigned urls expire, so the cached url is considered stale after a few minutes.
 */
export function useAttachmentPresignedUrl(
  key: string | null | undefined,
  props?: { enabled?: boolean; inline?: boolean },
) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });
  const inline = props?.inline ?? false;

  return useQuery({
    queryKey: attachmentsKeys.presignedUrl(key ?? '', inline),
    queryFn: () =>
      fetchAttachmentPresignedUrl(fetcher, key as string, { inline }),
    enabled: !!key && (props?.enabled ?? true),
    // The signed urls expire after 5 minutes on the server.
    staleTime: 4 * 60 * 1000,
    gcTime: 4 * 60 * 1000,
  });
}
