/**
 * Feature flags that live in the front end only, the server isn't aware of
 * them. They are off unless listed in `VITE_FEATURE_FLAGS` (comma separated).
 */
export const FeatureFlags = {
  DentalDaySheet: 'dental-day-sheet',
  GmailInvoices: 'gmail-invoices',
} as const;

const knownFlags: string[] = Object.values(FeatureFlags);

const enabledFlags = new Set(
  String(import.meta.env.VITE_FEATURE_FLAGS ?? '')
    .split(',')
    .map((flag) => flag.trim())
    .filter((flag) => knownFlags.includes(flag)),
);

export const isFeatureFlagEnabled = (flag: string): boolean =>
  enabledFlags.has(flag);
