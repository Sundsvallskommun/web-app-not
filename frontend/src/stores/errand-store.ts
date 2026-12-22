import { EnrichedSupportErrand, SupportMeasure } from '@data-contracts/backend/data-contracts';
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
  /** Counts the relations NOT has made from the errand while it is open, so those who read them read them again. */
  relationsVersion: number;
}

interface ErrandActions {
  /** Holds a freshly read or saved errand, which is no longer stale and has no failed save. */
  setErrand: (errand: EnrichedSupportErrand | undefined) => void;
  /**
   * Holds the errand's measures as read again, when something else than a write to them has changed them, such as a
   * file of theirs removed from the errand. Its version and the rest of it stay as they are.
   */
  setMeasures: (errandId: string, measures: SupportMeasure[]) => void;
  markStale: () => void;
  relationsChanged: () => void;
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
  relationsVersion: 0,
};

export const useErrandStore = create<ErrandStore>()(
  devtools(
    (set) => ({
      ...initialState,
      setErrand: (errand) => {
        set({ errand, stale: false, saveFailed: false });
      },
      setMeasures: (errandId, measures) => {
        set((state) => (state.errand?.id === errandId ? { errand: { ...state.errand, measures } } : {}));
      },
      markStale: () => {
        set({ stale: true });
      },
      relationsChanged: () => {
        set((state) => ({ relationsVersion: state.relationsVersion + 1 }));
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
