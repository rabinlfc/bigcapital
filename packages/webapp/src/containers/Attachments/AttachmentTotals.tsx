import { Button, Callout, Intent, Spinner } from '@blueprintjs/core';
import intl from 'react-intl-universal';
import { ViewAttachmentButton } from './ViewAttachmentButton';
import type { AttachmentFile } from './UploadAttachmentsPopoverContent';
import { Group, Stack } from '@/components';
import { AbilitySubject, AttachmentAction } from '@/constants/abilityOption';
import { useAbilityContext } from '@/hooks';
import { useAttachmentTotal } from '@/hooks/query/attachments';
import { formattedAmount } from '@/utils';

interface AttachmentTotalsProps {
  attachments?: AttachmentFile[];
  /** The transaction total that the documents should show. */
  total: number;
  currencyCode: string;
}

/**
 * Tell for each attached document whether its total is the same as the transaction's.
 */
export function AttachmentTotals({
  attachments = [],
  ...transaction
}: AttachmentTotalsProps) {
  const ability = useAbilityContext();
  const uploaded = attachments.filter((file) => !file.loading);

  if (
    !uploaded.length ||
    !ability.can(AttachmentAction.View, AbilitySubject.Attachment)
  ) {
    return null;
  }
  return (
    <Stack
      spacing={8}
      style={{ marginBottom: 20 }}
      data-testId="attachment-totals"
    >
      {uploaded.map((file) => (
        <AttachmentTotal key={file.key} file={file} {...transaction} />
      ))}
    </Stack>
  );
}

interface AttachmentTotalProps {
  file: AttachmentFile;
  total: number;
  currencyCode: string;
}

/**
 * Compare one document, without calling it a match unless a total was really read.
 */
function AttachmentTotal({ file, total, currencyCode }: AttachmentTotalProps) {
  const { data, isError, isFetching, refetch } = useAttachmentTotal(file.key);
  const name = file.originName;

  if (isFetching) {
    return (
      <Callout role="status">
        <Group>
          <Spinner size={16} />
          {intl.get('attachment_total.reading', { name })}
        </Group>
      </Callout>
    );
  }
  if (isError || !data) {
    return (
      <Callout role="status">
        <Group position="apart">
          {intl.get('attachment_total.error', { name })}
          <Button
            small
            text={intl.get('report.retry')}
            onClick={() => refetch()}
          />
        </Group>
      </Callout>
    );
  }
  const { amount, label } = data;
  if (amount === null) {
    return (
      <Callout role="status">
        <Group position="apart">
          {intl.get('attachment_total.unknown', { name })}
          <ViewAttachmentButton file={file} />
        </Group>
      </Callout>
    );
  }
  const difference = Math.round(amount * 100) - Math.round(total * 100);
  const isMatch = difference === 0;

  return (
    <Callout intent={isMatch ? Intent.SUCCESS : Intent.WARNING} role="status">
      <Group position="apart">
        <div>
          {intl.get(
            isMatch ? 'attachment_total.match' : 'attachment_total.mismatch',
            {
              name,
              amount: formattedAmount(amount, currencyCode),
              total: formattedAmount(total, currencyCode),
              difference: formattedAmount(
                Math.abs(difference) / 100,
                currencyCode,
              ),
            },
          )}{' '}
          {label && intl.get('attachment_total.label', { label })}
        </div>
        <ViewAttachmentButton file={file} />
      </Group>
    </Callout>
  );
}
