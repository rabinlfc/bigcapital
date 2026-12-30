import { withFormData, type ApiFetcher } from './fetch-utils';
import type { paths } from './schema';
import type { OpForPath, OpQueryParams, OpRequestBody, OpResponseBody } from './utils';

export const ATTACHMENTS_ROUTES = {
  LIST: '/api/attachments',
  BY_ID: '/api/attachments/{id}',
  DOCUMENTS: '/api/attachments/documents',
  UPLOAD_LIMITS: '/api/attachments/upload-limits',
  LINK: '/api/attachments/{id}/link',
  LINKS: '/api/attachments/{id}/links',
  TOTAL: '/api/attachments/{id}/total',
  PRESIGNED_URL: '/api/attachments/{id}/presigned-url',
} as const satisfies Record<string, keyof paths>;

export type DocumentsListResponse = OpResponseBody<OpForPath<typeof ATTACHMENTS_ROUTES.DOCUMENTS, 'get'>>;
export type UploadedDocument = DocumentsListResponse['data'][number];
export type GetDocumentsQuery = OpQueryParams<OpForPath<typeof ATTACHMENTS_ROUTES.DOCUMENTS, 'get'>>;

/** Retrieves the uploaded documents with the records they are linked to, the newest first. */
export async function fetchDocuments(
  fetcher: ApiFetcher,
  query?: GetDocumentsQuery
): Promise<DocumentsListResponse> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.DOCUMENTS).method('get').create();
  const { data } = await (get as (params: GetDocumentsQuery) => Promise<{ data: DocumentsListResponse }>)(
    query ?? {}
  );
  return data;
}

type ListOp = OpForPath<typeof ATTACHMENTS_ROUTES.LIST, 'get'>;
export type AttachmentsQuery = OpQueryParams<ListOp>;
export type AttachmentsResponse = OpResponseBody<ListOp>;
export type AttachmentDocument = AttachmentsResponse['documents'][number];
type LinksOp = OpForPath<typeof ATTACHMENTS_ROUTES.LINKS, 'get'>;
export type AttachmentLink = OpResponseBody<LinksOp>[number];
export type AttachmentTotal = OpResponseBody<
  OpForPath<typeof ATTACHMENTS_ROUTES.TOTAL, 'get'>
>;

/**
 * Lists the tenant's uploaded documents in descending upload order.
 */
export async function fetchAttachments(
  fetcher: ApiFetcher,
  query: AttachmentsQuery = {}
): Promise<AttachmentsResponse> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.LIST).method('get').create();
  const { data } = await get(query);
  return data;
}

/**
 * Lists the transactions the current user can open from an attachment.
 */
export async function fetchAttachmentLinks(
  fetcher: ApiFetcher,
  key: string,
  signal?: AbortSignal
): Promise<AttachmentLink[]> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.LINKS).method('get').create();
  const { data } = await get({ id: key }, { signal });
  return data;
}

/**
 * Reads the total printed on an attachment, which takes a few seconds for a scan.
 */
export async function fetchAttachmentTotal(
  fetcher: ApiFetcher,
  key: string,
  signal?: AbortSignal
): Promise<AttachmentTotal> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.TOTAL).method('get').create();
  const { data } = await get({ id: key }, { signal });
  return data;
}

/**
 * Fetches the original bytes through the authenticated attachment endpoint.
 */
export async function fetchAttachmentBlob(
  fetcher: ApiFetcher,
  key: string,
  signal?: AbortSignal
): Promise<Blob> {
  const get = fetcher.path(ATTACHMENTS_ROUTES.BY_ID).method('get').create();
  const { data } = await get(
    { id: key },
    { headers: { accept: 'application/octet-stream' }, signal }
  );
  if (!(data instanceof Blob)) {
    throw new Error('Expected a file from the attachment endpoint.');
  }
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

export type LinkAttachmentBody = OpRequestBody<OpForPath<typeof ATTACHMENTS_ROUTES.LINK, 'post'>>;

/** Attaches an uploaded document to an existing transaction. */
export async function linkAttachment(
  fetcher: ApiFetcher,
  id: string,
  body: LinkAttachmentBody
): Promise<void> {
  const post = fetcher.path(ATTACHMENTS_ROUTES.LINK).method('post').create();
  await (post as unknown as (params: { id: string } & LinkAttachmentBody) => Promise<unknown>)({
    id,
    ...body,
  });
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
