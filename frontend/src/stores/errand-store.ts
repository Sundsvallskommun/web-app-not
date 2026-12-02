import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface ErrandState {
  /** The SupportManagement errand currently open in the app. */
  errand: EnrichedSupportErrand | undefined;
}

interface ErrandActions {
  setErrand: (errand: EnrichedSupportErrand | undefined) => void;
  reset: () => void;
}

type ErrandStore = ErrandState & ErrandActions;

const initialState: ErrandState = {
  errand: undefined,
};

export const useErrandStore = create<ErrandStore>()(
  devtools(
    (set) => ({
      ...initialState,
      setErrand: (errand) => {
        set({ errand });
      },
      reset: () => {
        set(initialState);
      },
    }),
    { name: 'errand-store', enabled: __DEV__ }
  )
);
