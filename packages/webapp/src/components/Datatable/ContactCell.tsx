import React from 'react';
import styles from './ContactCell.module.scss';
import type { LogoContact } from '@/utils/contactLogo';
import { getContactLogoUrl } from '@/utils/contactLogo';

interface ContactCellProps {
  contact?: (LogoContact & { email?: string | null }) | null;
}

/** Logos that couldn't be loaded, to not request them again on each row. */
const failedLogos = new Set<string>();

function ContactLogo({ src }: { src: string }) {
  const [isLoaded, setIsLoaded] = React.useState(false);
  const [isFailed, setIsFailed] = React.useState(failedLogos.has(src));

  if (isFailed) return null;

  return (
    <img
      className={styles.logo}
      src={src}
      alt=""
      loading="lazy"
      referrerPolicy="origin"
      data-loaded={isLoaded}
      onLoad={() => setIsLoaded(true)}
      onError={() => {
        failedLogos.add(src);
        setIsFailed(true);
      }}
    />
  );
}

/** First letters of the first and last words. */
const getInitials = (name: string) => {
  const words = name.split(/[^\p{L}\p{N}]+/u).filter(Boolean);
  const picked = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return picked.map((word) => [...word][0].toUpperCase()).join('');
};

/** Contact of a table row: logo or initials, name and the email if any. */
export function ContactCell({ contact }: ContactCellProps) {
  if (!contact?.displayName) return null;

  const { displayName, email } = contact;
  const logoUrl = getContactLogoUrl(contact);

  return (
    <span className={styles.root}>
      {/* Drawn by CSS, so the initials stay out of the cell text. */}
      <span
        className={styles.avatar}
        data-initials={getInitials(displayName)}
        aria-hidden="true"
      >
        {logoUrl && <ContactLogo key={logoUrl} src={logoUrl} />}
      </span>
      <span className={styles.text}>
        <span className={styles.name}>{displayName}</span>
        {email && <span className={styles.email}>{email}</span>}
      </span>
    </span>
  );
}
