import { lazy } from 'react';

const DocumentDeleteAlert = lazy(() =>
  import('./DocumentDeleteAlert').then((m) => ({
    default: m.DocumentDeleteAlert,
  })),
);

/**
 * Documents alerts.
 */
export const DocumentsAlerts = [
  { name: 'document-delete', component: DocumentDeleteAlert },
];
