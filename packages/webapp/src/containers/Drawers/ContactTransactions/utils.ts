import moment from 'moment';

/**
 * Date range covering a contact's whole history, for the drawer report query.
 * @returns {{ fromDate: string; toDate: string }}
 */
export const getAllTimeDateRange = () => ({
  fromDate: '1970-01-01',
  toDate: moment().format('YYYY-MM-DD'),
});
