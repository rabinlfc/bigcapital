import {
  deleteAttachment,
  fetchAttachment,
  uploadAttachment,
} from '@bigcapital/sdk-ts';
import { useMutation, UseMutationOptions } from '@tanstack/react-query';
import { downloadFile } from '../../useDownloadFile';
import { useApiFetcher } from '../../useRequest';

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
  return useMutation({
    ...props,
    mutationFn: (values) => uploadAttachment(fetcher, toFormData(values)),
  });
}

export function useDeleteAttachment(
  props?: UseMutationOptions<void, Error, string>,
) {
  const fetcher = useApiFetcher();
  return useMutation({
    ...props,
    mutationFn: (key: string) => deleteAttachment(fetcher, key),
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
      downloadFile(await fetchAttachment(fetcher, key), filename);
    },
  });
}
