import { Button, InputGroup, Intent } from '@blueprintjs/core';
import { useFormikContext } from 'formik';
import { useRef, useState } from 'react';
import intl from 'react-intl-universal';
import { useBillFormContext } from './BillFormProvider';
import {
  getFilledEntries,
  mergeBillEntries,
  unmergeBillEntries,
  type UnmergedBillValues,
} from './mergeBillEntries';
import type { BillFormValues } from './utils';
import { AppToaster, Group } from '@/components';
import {
  useAiAssistantStatus,
  useSummarizeLines,
} from '@/hooks/query/ai-assistant';

/**
 * Merges all the bill lines into one line of the document total, and back. The
 * typed description is used, or else the AI model summarizes the lines.
 */
export function BillMergeDescription() {
  const { values, initialValues, setValues } =
    useFormikContext<BillFormValues>();
  const { documentTotal } = useBillFormContext();
  const { data: status } = useAiAssistantStatus();
  const { mutateAsync: summarizeLines } = useSummarizeLines();

  const [description, setDescription] = useState('');
  const [isMerging, setIsMerging] = useState(false);
  const [unmerged, setUnmerged] = useState<UnmergedBillValues | null>(null);

  // The form is reset after saving, the kept lines belong to the saved bill.
  const isMerged = !!unmerged && values.entries !== initialValues.entries;

  // A summary left in the field isn't used for other lines.
  const lastSummary = useRef('');
  const typedDescription =
    description.trim() !== lastSummary.current ? description.trim() : '';

  // Merging again starts from the original lines and the ones added since.
  const getUnmergedValues = (current: BillFormValues): UnmergedBillValues =>
    isMerged
      ? unmergeBillEntries(unmerged, current.entries)
      : {
          entries: current.entries,
          discount: current.discount,
          adjustment: current.adjustment,
        };

  const linesCount = getFilledEntries(values.entries).length;
  const canMerge = typedDescription
    ? linesCount > 0
    : linesCount > 1 && !!status?.enabled;

  // The form may change while the lines are summarized.
  const latestValues = useRef(values);
  latestValues.current = values;

  const handleMerge = async () => {
    setIsMerging(true);
    try {
      const descriptions = getUnmergedValues(values)
        .entries.map((entry) => entry.description?.trim())
        .filter(Boolean);
      const summary = typedDescription || (await summarizeLines(descriptions));

      const current = latestValues.current;
      const original = getUnmergedValues(current);

      setValues({
        ...current,
        ...mergeBillEntries(
          { ...current, ...original },
          summary,
          documentTotal,
        ),
      });
      setUnmerged(original);
      lastSummary.current = summary;
      setDescription(summary);
    } catch {
      AppToaster.show({
        message: intl.get('bill.merge_description.failed'),
        intent: Intent.DANGER,
      });
    } finally {
      setIsMerging(false);
    }
  };

  const handleUnmerge = () => {
    setValues({ ...values, ...getUnmergedValues(values) });
    setUnmerged(null);
    lastSummary.current = '';
    setDescription('');
  };

  return (
    <Group spacing={8} style={{ flex: 1 }}>
      <InputGroup
        style={{ flex: '0 1 440px', minWidth: 0 }}
        value={description}
        onChange={(event) => setDescription(event.target.value)}
        // Enter would submit the bill.
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return;
          event.preventDefault();
          if (canMerge && !isMerging) handleMerge();
        }}
        maxLength={255}
        disabled={isMerging}
        placeholder={intl.get('bill.merge_description.placeholder')}
        aria-label={intl.get('bill.merge_description.placeholder')}
      />
      <Button onClick={handleMerge} loading={isMerging} disabled={!canMerge}>
        {intl.get('bill.merge_description.button')}
      </Button>
      {isMerged && (
        <Button minimal onClick={handleUnmerge} disabled={isMerging}>
          {intl.get('bill.merge_description.unmerge')}
        </Button>
      )}
    </Group>
  );
}
