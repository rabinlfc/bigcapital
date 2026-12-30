import { createReducer } from '@reduxjs/toolkit';
import { persistReducer, purgeStoredState } from 'redux-persist';
import storage from 'redux-persist/lib/storage';
import type { TableQuery } from '@/store/store.types';
import { createTableStateTransform } from '@/store/table-state.persist';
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

export const defaultTableQuery: Partial<TableQuery> = {
  pageSize: 150,
  pageIndex: 0,
  filterRoles: [],
  // Unsorted, so each status group follows its own order (see groupByStatus).
  sortBy: [],
  viewSlug: null,
};

const initialState: BillsState = {
  tableState: defaultTableQuery,
  selectedRows: [],
};

const STORAGE_KEY = 'bigcapital:bills';

const CONFIG = {
  key: STORAGE_KEY,
  whitelist: ['tableState'],
  transforms: [createTableStateTransform(defaultTableQuery)],
  storage,
};

const reducerInstance = createReducer(initialState, {
  ...createTableStateReducers('BILLS', defaultTableQuery),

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
