import { useMemo } from 'react';
import { useLocation } from 'react-router-dom';
import { transformAttachmentsToForm } from './utils';
import type { AttachmentFormValue } from './utils';

/** Location state that pre-fills the attachments of a new transaction. */
export interface PrefilledAttachmentsState {
  attachments: AttachmentFormValue[];
}

/**
 * Retrieves the attachments form value passed through the location state, e.g.
 * once a transaction is created from an uploaded document.
 */
export function usePrefilledAttachments() {
  const { state } = useLocation();

  return useMemo(() => transformAttachmentsToForm(state), [state]);
}
