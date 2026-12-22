import { withFormData, type ApiFetcher } from './fetch-utils';
import { paths } from './schema';
import { OpForPath, OpQueryParams, OpResponseBody } from './utils';

export const ATTACHMENTS_ROUTES = {
  LIST: '/api/attachments',
  BY_ID: '/api/attachments/{id}',
  UPLOAD_LIMITS: '/api/attachments/upload-limits',
  PRESIGNED_URL: '/api/attachments/{id}/presigned-url',
} as const satisfies Record<string, keyof paths>;

export type DocumentsListResponse = OpResponseBody<OpForPath<typeof ATTACHMENTS_ROUTES.LIST, 'get'>>;
export type UploadedDocument = DocumentsListResponse['data'][number];
export type GetDocumentsQuery = OpQueryParams<OpForPath<typeof ATTACHMENTS_ROUTES.LIST, 'get'>>;

/** Retrieves the uploaded documents, the newest first. */
export async function fetchDocuments(
  fetcher: ApiFetcher,
  query?: GetDocumentsQuery
): Promise<DocumentsListResponse> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.LIST).method('get').create();
  const { data } = await (get as (params: GetDocumentsQuery) => Promise<{ data: DocumentsListResponse }>)(
    query ?? {}
  );
  return data;
}

/** Response shape from POST /api/attachments (upload). Schema may not define it; server returns { data }. */
export interface UploadAttachmentResponse {
  id: number;
  key: string;
  mimeType: string;
  originName: string;
  size: number;
  createdAt: string;
}

/**
 * Upload an attachment via multipart/form-data. The generated typed fetcher's
 * JSON body serializer would turn a `FormData` instance into `"{}"` (dropping
 * the file entirely), so the body is smuggled through the `withFormData` init
 * property that the form-data middleware swaps back in before `fetch` runs.
 * Same pattern as `uploadImportFile`; keeps the call on the full middleware
 * pipeline (camelCase response transform, `ApiError` on failure).
 */
export async function uploadAttachment(
  fetcher: ApiFetcher,
  formData: FormData
): Promise<UploadAttachmentResponse> {
  const post = fetcher.path(ATTACHMENTS_ROUTES.LIST).method('post').create();
  const res = (await post({} as never, withFormData(formData))) as {
    data?: { data?: UploadAttachmentResponse };
  };
  const data = res?.data?.data;
  if (!data) {
    throw new Error('Upload attachment: no data in response');
  }
  return data;
}

export async function deleteAttachment(fetcher: ApiFetcher, id: string): Promise<void> {
  const del = fetcher.path(ATTACHMENTS_ROUTES.BY_ID).method('delete').create();
  await del({ id });
}

export interface AttachmentUploadLimitsResponse {
  /** The largest file accepted in bytes, null when unlimited. */
  maxFileSize: number | null;
}

/** Retrieves the upload limits, they depend on where the server stores files. */
export async function fetchAttachmentUploadLimits(
  fetcher: ApiFetcher
): Promise<AttachmentUploadLimitsResponse> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.UPLOAD_LIMITS).method('get').create();
  const { data } = await get({} as never);
  return data as unknown as AttachmentUploadLimitsResponse;
}

export interface AttachmentPresignedUrlResponse {
  presignedUrl: string;
}

export async function fetchAttachmentPresignedUrl(
  fetcher: ApiFetcher,
  id: string,
  options?: { inline?: boolean }
): Promise<AttachmentPresignedUrlResponse> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.PRESIGNED_URL).method('get').create();
  const { data } = await get({ id, ...(options?.inline && { inline: true }) });
  return data as unknown as AttachmentPresignedUrlResponse;
}
