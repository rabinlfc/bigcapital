import {
  deleteAttachment,
  fetchAttachmentPresignedUrl,
  fetchAttachmentUploadLimits,
  fetchDocuments,
  uploadAttachment,
} from '@bigcapital/sdk-ts';
import {
  keepPreviousData,
  useMutation,
  UseMutationOptions,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query';
import { useApiFetcher } from '../../useRequest';
import { attachmentsKeys } from './query-keys';
import type {
  AttachmentPresignedUrlResponse,
  GetDocumentsQuery,
} from '@bigcapital/sdk-ts';

type UploadAttachmentResponse = Awaited<ReturnType<typeof uploadAttachment>>;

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

export function useGetPresignedUrlAttachment(
  props?: UseMutationOptions<AttachmentPresignedUrlResponse, Error, string>,
) {
  const fetcher = useApiFetcher({ enableCamelCaseTransform: true });
  return useMutation({
    ...props,
    mutationFn: (key: string) => fetchAttachmentPresignedUrl(fetcher, key),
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
