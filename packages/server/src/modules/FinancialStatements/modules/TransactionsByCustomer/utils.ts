import * as moment from 'moment';

export const getTransactionsByCustomerDefaultQuery = () => {
  return {
    fromDate: moment().startOf('year').format('YYYY-MM-DD'),
    toDate: moment().endOf('year').format('YYYY-MM-DD'),
    numberFormat: {
      precision: 2,
      divideOn1000: false,
      showZero: false,
      formatMoney: 'total',
      negativeFormat: 'mines',
    },
    comparison: {
      percentageOfColumn: true,
    },
    noneZero: false,
    noneTransactions: true,
    customersIds: [],
  };
};
