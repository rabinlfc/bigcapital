import { Button, FormGroup, InputGroup, Intent } from '@blueprintjs/core';
import { useState } from 'react';
import intl from 'react-intl-universal';
import styles from './GmailInvoices.module.scss';
import { parseBlockedSender } from './utils';
import type { FormEvent } from 'react';

interface BlockedSendersProps {
  /** Email addresses and domains. */
  blockedSenders: string[];
  /** Returns false if the rule couldn't be saved. */
  onBlock: (rule: string) => boolean;
  onUnblock: (rule: string) => void;
}

/** The rules of the senders whose emails are always left out. */
export function BlockedSenders({
  blockedSenders,
  onBlock,
  onUnblock,
}: BlockedSendersProps) {
  const [value, setValue] = useState('');
  const [isInvalid, setIsInvalid] = useState(false);

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const rule = parseBlockedSender(value);

    setIsInvalid(!rule);
    if (rule && onBlock(rule)) setValue('');
  };

  return (
    <div className={styles.blocked}>
      <form onSubmit={handleSubmit}>
        <FormGroup
          label={intl.get('gmail_invoices.block_label')}
          labelFor="gmail-blocked-sender"
          intent={isInvalid ? Intent.DANGER : Intent.NONE}
          helperText={intl.get(
            isInvalid
              ? 'gmail_invoices.block_invalid'
              : 'gmail_invoices.block_help',
          )}
        >
          <div className={styles.blockedInput}>
            <InputGroup
              id="gmail-blocked-sender"
              fill
              value={value}
              placeholder="news@example.com, example.com"
              intent={isInvalid ? Intent.DANGER : Intent.NONE}
              aria-invalid={isInvalid}
              onChange={(event) => {
                setValue(event.target.value);
                setIsInvalid(false);
              }}
            />
            <Button type="submit" disabled={!value.trim()}>
              {intl.get('gmail_invoices.block')}
            </Button>
          </div>
        </FormGroup>
      </form>

      {blockedSenders.length === 0 ? (
        <p className={styles.empty}>
          {intl.get('gmail_invoices.blocked_empty')}
        </p>
      ) : (
        <ul className={styles.blockedList}>
          {blockedSenders.map((rule) => (
            <li key={rule}>
              {rule}
              <Button
                variant="minimal"
                size="small"
                aria-label={`${intl.get('gmail_invoices.unblock')} ${rule}`}
                onClick={() => onUnblock(rule)}
              >
                {intl.get('gmail_invoices.unblock')}
              </Button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
