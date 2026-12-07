import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

interface ErrandState {
  /** The SupportManagement errand currently open in the app. */
  errand: EnrichedSupportErrand | undefined;
  /** Someone else changed the errand since it was read: a save was refused until it is read again. */
  stale: boolean;
  /** Saves sent or waiting to be sent. */
  pendingSaves: number;
  /**
   * The last save failed for another reason than a conflict; cleared by the next one that succeeds, and whenever an
   * errand is read, so it does not carry over to another errand or a reloaded one.
   */
  saveFailed: boolean;
}

interface ErrandActions {
  /** Holds a freshly read or saved errand, which is no longer stale and has no failed save. */
  setErrand: (errand: EnrichedSupportErrand | undefined) => void;
  markStale: () => void;
  beginSave: () => void;
  endSave: (failed: boolean) => void;
  reset: () => void;
}

type ErrandStore = ErrandState & ErrandActions;

const initialState: ErrandState = {
  errand: undefined,
  stale: false,
  pendingSaves: 0,
  saveFailed: false,
};

export const useErrandStore = create<ErrandStore>()(
  devtools(
    (set) => ({
      ...initialState,
      setErrand: (errand) => {
        set({ errand, stale: false, saveFailed: false });
      },
      markStale: () => {
        set({ stale: true });
      },
      beginSave: () => {
        set((state) => ({ pendingSaves: state.pendingSaves + 1 }));
      },
      endSave: (failed) => {
        set((state) => ({ pendingSaves: state.pendingSaves - 1, saveFailed: failed }));
      },
      reset: () => {
        set(initialState);
      },
    }),
    { name: 'errand-store', enabled: __DEV__ }
  )
);
