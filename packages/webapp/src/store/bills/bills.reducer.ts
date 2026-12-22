import { createReducer } from '@reduxjs/toolkit';
import { persistReducer, purgeStoredState } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import type { TableQuery } from '@/store/store.types';
import { createStatusFilterRole } from '@/constants/statusFilter';
import { createTableStateReducers } from '@/store/table-state.reducer';
import {
  RESET,
  BILLS_SET_SELECTED_ROWS,
  BILLS_RESET_SELECTED_ROWS,
} from '@/store/types';

interface BillsState {
  tableState: Partial<TableQuery>;
  selectedRows: number[];
}

export const defaultTableQuery = {
  pageSize: 150,
  pageIndex: 0,
  filterRoles: [],
  sortBy: [{ id: 'bill_date', desc: true }],
  viewSlug: null,
};

/** The table opens with the overdue filter selected. */
const initialTableQuery: Partial<TableQuery> = {
  ...defaultTableQuery,
  filterRoles: [createStatusFilterRole('overdue')],
};

const initialState: BillsState = {
  tableState: initialTableQuery,
  selectedRows: [],
};

const STORAGE_KEY = 'bigcapital:bills';

const CONFIG = {
  key: STORAGE_KEY,
  whitelist: [],
  storage,
};

const reducerInstance = createReducer(initialState, {
  ...createTableStateReducers('BILLS', initialTableQuery),

  [BILLS_SET_SELECTED_ROWS]: (
    state: BillsState,
    action: { payload: number[] },
  ) => {
    state.selectedRows = action.payload;
  },

  [BILLS_RESET_SELECTED_ROWS]: (state: BillsState) => {
    state.selectedRows = [];
  },

  [RESET]: () => {
    purgeStoredState(CONFIG);
  },
});

export const billsPersistReducer = persistReducer(CONFIG, reducerInstance);
