import { useMediaQuery } from './useMediaQuery';
import {
  COMPACT_SCREEN,
  FITTED_TABLE_SCREEN,
  PHONE_SCREEN,
} from '@/constants/breakpoints';

// Read on the first render, so that the layout does not jump after it.
const options = { getInitialValueInEffect: false };

export const useIsCompactScreen = () =>
  Boolean(useMediaQuery(COMPACT_SCREEN, undefined, options));

export const useIsPhoneScreen = () =>
  Boolean(useMediaQuery(PHONE_SCREEN, undefined, options));

export const useIsFittedTableScreen = () =>
  Boolean(useMediaQuery(FITTED_TABLE_SCREEN, undefined, options));
