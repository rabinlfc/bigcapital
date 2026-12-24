import { Callout, Intent, Spinner } from '@blueprintjs/core';
import { useFormikContext } from 'formik';
import { useEffect, useMemo, useRef, useState } from 'react';
import intl from 'react-intl-universal';
import { CreateContactButton } from './CreateContactButton';
import { getReadableAttachments, getTotalDifference } from './utils';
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

export interface DocumentAutofillContact {
  id: number;
  currencyCode?: string | null;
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
  /** The vendors or customers to select from. */
  contacts: DocumentAutofillContact[];
  /** Retrieves the form values that select the contact. */
  getContactValues: (contact: DocumentAutofillContact) => Partial<T>;
  /** The current total of the form. */
  total: number;
  /** Receives the total of the read document, null once it's removed. */
  onTotalChange?: (total: number | null) => void;
}

/**
 * Reads the document attached to a new transaction and fills the form with it.
 * The first readable document is used, the ones attached later aren't.
 */
export function DocumentAutofill<T extends DocumentAutofillValues>({
  type,
  getValues,
  hasContact,
  contacts,
  getContactValues,
  total,
  onTotalChange,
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

  const documentTotal = (document && prefill?.total) ?? null;
  useEffect(() => {
    onTotalChange?.(documentTotal);
  }, [documentTotal, onTotalChange]);

  // The contacts there were before creating the missing one. The form of the new
  // contact doesn't return its id, so it's found by not being one of them.
  const previousContactsIds = useRef<Set<number> | null>(null);
  const handleCreateContact = () => {
    previousContactsIds.current = new Set(contacts.map(({ id }) => id));
  };
  useEffect(() => {
    const previousIds = previousContactsIds.current;
    const created =
      previousIds && contacts.find(({ id }) => !previousIds.has(id));
    if (!created) return;

    previousContactsIds.current = null;
    if (!hasContact(values)) {
      setValues({ ...values, ...getContactValues(created) });
    }
  }, [contacts, values, hasContact, getContactValues, setValues]);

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
      prefill.total !== null &&
      getTotalDifference(total, prefill.total) !== 0 &&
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
      {!hasContact(values) && prefill.contactName && (
        <CreateContactButton
          type={type}
          companyName={prefill.contactName}
          onClick={handleCreateContact}
        />
      )}
    </Callout>
  );
}
