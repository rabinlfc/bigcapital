import { createReducer } from '@reduxjs/toolkit';
import { persistReducer, purgeStoredState } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import type { TableQuery } from '@/store/store.types';
import { createTableStateTransform } from '@/store/table-state.persist';
import { createTableStateReducers } from '@/store/table-state.reducer';
import {
  RESET,
  INVOICES_SET_SELECTED_ROWS,
  INVOICES_RESET_SELECTED_ROWS,
} from '@/store/types';

interface InvoicesState {
  tableState: Partial<TableQuery>;
  selectedRows: number[];
}

export const defaultTableQuery: Partial<TableQuery> = {
  pageSize: 150,
  pageIndex: 0,
  filterRoles: [],
  // Unsorted, so each status group follows its own order (see groupByStatus).
  sortBy: [],
  viewSlug: null,
};

const initialState: InvoicesState = {
  tableState: defaultTableQuery,
  selectedRows: [],
};

const STORAGE_KEY = 'bigcapital:invoices';

const CONFIG = {
  key: STORAGE_KEY,
  whitelist: ['tableState'],
  transforms: [createTableStateTransform(defaultTableQuery)],
  storage,
};

const reducerInstance = createReducer(initialState, {
  ...createTableStateReducers('INVOICES', defaultTableQuery),

  [INVOICES_SET_SELECTED_ROWS]: (
    state: InvoicesState,
    action: { payload: number[] },
  ) => {
    state.selectedRows = action.payload;
  },

  [INVOICES_RESET_SELECTED_ROWS]: (state: InvoicesState) => {
    state.selectedRows = [];
  },

  [RESET]: () => {
    purgeStoredState(CONFIG);
  },
});

export const salesInvoicesPersistReducer = persistReducer(
  CONFIG,
  reducerInstance,
);
