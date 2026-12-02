import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface ErrandState {
  /** The SupportManagement errand currently open in the app. */
  errand: EnrichedSupportErrand | undefined;
  /** Someone else changed the errand since it was read: a save was refused until it is read again. */
  stale: boolean;
}

interface ErrandActions {
  /** Holds a freshly read or saved errand, which is no longer stale. */
  setErrand: (errand: EnrichedSupportErrand | undefined) => void;
  markStale: () => void;
  reset: () => void;
}

type ErrandStore = ErrandState & ErrandActions;

const initialState: ErrandState = {
  errand: undefined,
  stale: false,
};

export const useErrandStore = create<ErrandStore>()(
  devtools(
    (set) => ({
      ...initialState,
      setErrand: (errand) => {
        set({ errand, stale: false });
      },
      markStale: () => {
        set({ stale: true });
      },
      reset: () => {
        set(initialState);
      },
    }),
    { name: 'errand-store', enabled: __DEV__ }
  )
);
