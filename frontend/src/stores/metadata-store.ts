import { SupportMetadata } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { createJSONStorage, devtools, persist } from 'zustand/middleware';

const STALE_TIME_MS = 30 * 60 * 1000;

interface MetadataState {
  supportMetadata: SupportMetadata | undefined;
  lastFetched: number | null;
}

interface MetadataActions {
  setSupportMetadata: (metadata: SupportMetadata) => void;
  isStale: () => boolean;
  reset: () => void;
}

type MetadataStore = MetadataState & MetadataActions;

const initialState: MetadataState = {
  supportMetadata: undefined,
  lastFetched: null,
};

/** Kept in localStorage, so a reload within {@link STALE_TIME_MS} skips refetching. */
export const useMetadataStore = create<MetadataStore>()(
  devtools(
    persist(
      (set, get) => ({
        ...initialState,
        setSupportMetadata: (supportMetadata) => set({ supportMetadata, lastFetched: Date.now() }),
        isStale: () => {
          const { lastFetched } = get();
          return lastFetched === null || Date.now() - lastFetched > STALE_TIME_MS;
        },
        reset: () => set(initialState),
      }),
      {
        name: `${process.env.NEXT_PUBLIC_APP_NAME}-metadata-store`,
        storage: createJSONStorage(() => localStorage),
        partialize: ({ supportMetadata, lastFetched }) => ({ supportMetadata, lastFetched }),
      }
    ),
    { name: 'metadata-store', enabled: __DEV__ }
  )
);
