import { getGroupDividers } from '../groupDividers';

const getLabel = (record: { id: number; group: string }) => record.group;

describe('getGroupDividers', () => {
  it('labels the last row of each group with the group that follows', () => {
    const data = [
      { id: 7, group: 'Overdue' },
      { id: 3, group: 'Overdue' },
      { id: 9, group: 'Due' },
      { id: 1, group: 'Paid' },
    ];
    expect(getGroupDividers(data, getLabel)).toEqual({ 3: 'Due', 9: 'Paid' });
  });

  it('draws no divider within a single group or an empty list', () => {
    expect(getGroupDividers([{ id: 1, group: 'Paid' }], getLabel)).toEqual({});
    expect(getGroupDividers([], getLabel)).toEqual({});
  });
});
