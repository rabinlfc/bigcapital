/** Maps the last row of each group to the label of the group that follows. */
export function getGroupDividers<TRecord extends { id: number }>(
  data: readonly TRecord[],
  getGroupLabel: (record: TRecord) => string,
): Record<string, string> {
  const dividers: Record<string, string> = {};

  data.slice(1).forEach((record, index) => {
    const label = getGroupLabel(record);
    if (label !== getGroupLabel(data[index])) {
      dividers[String(data[index].id)] = label;
    }
  });
  return dividers;
}
