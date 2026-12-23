import { Callout, Intent, Spinner } from '@blueprintjs/core';
import { useFormikContext } from 'formik';
import { useEffect, useMemo, useRef, useState } from 'react';
import intl from 'react-intl-universal';
import { getReadableAttachments, isTotalDifferent } from './utils';
import type {
  DocumentExtractionType,
  DocumentPrefill,
} from '@/hooks/query/ai-assistant';
import { Group } from '@/components';
import {
  useAiAssistantStatus,
  useDocumentExtraction,
} from '@/hooks/query/ai-assistant';

interface DocumentAutofillValues {
  attachments: unknown[];
  currencyCode: string;
}

interface DocumentAutofillProps<T extends DocumentAutofillValues> {
  type: DocumentExtractionType;
  /** Retrieves the form values to change once the document is read. */
  getValues: (
    prefill: DocumentPrefill,
    values: T,
    initialValues: T,
  ) => Partial<T>;
  /** Whether a vendor or customer is selected. */
  hasContact: (values: T) => boolean;
}

/**
 * Reads the document attached to a new transaction and fills the form with it.
 * The first readable document is used, the ones attached later aren't.
 */
export function DocumentAutofill<T extends DocumentAutofillValues>({
  type,
  getValues,
  hasContact,
}: DocumentAutofillProps<T>) {
  const { values, initialValues, setValues } = useFormikContext<T>();
  const { data: status } = useAiAssistantStatus();

  const attachments = useMemo(
    () => getReadableAttachments(values.attachments),
    [values.attachments],
  );
  const [documentKey, setDocumentKey] = useState<string>();
  const document = attachments.find(({ key }) => key === documentKey);

  // Keeps the current document until it's removed. The uploader adds the new
  // attachments to the start.
  useEffect(() => {
    if (!document) setDocumentKey(attachments[attachments.length - 1]?.key);
  }, [document, attachments]);

  const {
    data: prefill,
    isFetching,
    isError,
  } = useDocumentExtraction(
    type,
    status?.documentExtraction ? document?.key : undefined,
  );

  // Fills the form once per document, to not revert the later changes.
  const filledKey = useRef<string>();
  useEffect(() => {
    if (!document) {
      filledKey.current = undefined;
      return;
    }
    if (!prefill || filledKey.current === document.key) return;

    filledKey.current = document.key;
    setValues({ ...values, ...getValues(prefill, values, initialValues) });
  }, [document, prefill, values, initialValues, getValues, setValues]);

  if (!document) return null;

  const name = document.originName;

  if (isFetching) {
    return (
      <Callout compact icon={null} style={{ borderRadius: 0 }}>
        <Group spacing={10}>
          <Spinner size={16} />
          <span>{intl.get('document_autofill.reading', { name })}</span>
        </Group>
      </Callout>
    );
  }
  if (isError) {
    return (
      <Callout compact intent={Intent.WARNING} style={{ borderRadius: 0 }}>
        {intl.get('document_autofill.failed', { name })}
      </Callout>
    );
  }
  if (!prefill) return null;

  const warnings = [
    !hasContact(values) &&
      (prefill.contactName
        ? intl.get(`document_autofill.${type}.contact_not_found`, {
            name: prefill.contactName,
          })
        : intl.get(`document_autofill.${type}.contact_not_read`)),
    prefill.lines.length === 0 && intl.get('document_autofill.no_lines'),
    prefill.lines.length > 0 &&
      isTotalDifferent(prefill) &&
      intl.get('document_autofill.total_different', { total: prefill.total }),
    prefill.currencyCode &&
      prefill.currencyCode !== values.currencyCode &&
      intl.get('document_autofill.currency_different', {
        currency: prefill.currencyCode,
      }),
  ].filter(Boolean);

  return (
    <Callout
      compact
      intent={warnings.length > 0 ? Intent.WARNING : Intent.PRIMARY}
      style={{ borderRadius: 0 }}
    >
      {intl.get('document_autofill.filled', { name })}
      {warnings.map((warning) => (
        <div key={String(warning)}>{warning}</div>
      ))}
    </Callout>
  );
}
