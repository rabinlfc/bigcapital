import { createReducer } from '@reduxjs/toolkit';
import { persistReducer, purgeStoredState } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import type { TableQuery } from '@/store/store.types';
import { createStatusFilterRole } from '@/constants/statusFilter';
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
  sortBy: [{ id: 'invoice_date', desc: true }],
  viewSlug: null,
};

/** The table opens with the overdue filter selected. */
const initialTableQuery: Partial<TableQuery> = {
  ...defaultTableQuery,
  filterRoles: [createStatusFilterRole('overdue')],
};

const initialState: InvoicesState = {
  tableState: initialTableQuery,
  selectedRows: [],
};

const STORAGE_KEY = 'bigcapital:invoices';

const CONFIG = {
  key: STORAGE_KEY,
  whitelist: [],
  storage,
};

const reducerInstance = createReducer(initialState, {
  ...createTableStateReducers('INVOICES', initialTableQuery),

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
