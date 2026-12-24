/**
 * Publishable Logo.dev key (`pk_…`). It ends up in the browser, so never use
 * the secret one. The logos are off without it.
 */
const LOGO_DEV_KEY = String(
  import.meta.env.VITE_LOGO_DEV_PUBLISHABLE_KEY ?? '',
).trim();

const LOGO_SIZE = 32;

export interface LogoContact {
  displayName?: string | null;
  website?: string | null;
  contactType?: string | null;
}

const getDomain = (website?: string | null): string | null => {
  const value = website?.trim();
  if (!value) return null;
  try {
    const { hostname } = new URL(
      /^https?:\/\//i.test(value) ? value : `https://${value}`,
    );
    return hostname.includes('.') ? hostname.replace(/^www\./, '') : null;
  } catch {
    return null;
  }
};

/**
 * Logo.dev image url of the contact, by its website or else by its name.
 * Names of individuals are never sent.
 */
export const getContactLogoUrl = (contact: LogoContact): string | null => {
  if (!LOGO_DEV_KEY.startsWith('pk_') || contact.contactType === 'individual') {
    return null;
  }
  const domain = getDomain(contact.website);
  const name = contact.displayName?.trim();
  if (!domain && !name) return null;

  const path = domain ?? `name/${encodeURIComponent(name as string)}`;
  const params = new URLSearchParams({
    token: LOGO_DEV_KEY,
    size: String(LOGO_SIZE),
    retina: 'true',
    format: 'webp',
    // Fails if there is no logo, so our own initials are kept.
    fallback: '404',
  });
  return `https://img.logo.dev/${path}?${params}`;
};
