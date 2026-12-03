import { SupportMetadata } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { createJSONStorage, devtools, persist } from 'zustand/middleware';

interface MetadataState {
  supportMetadata: SupportMetadata | undefined;
}

interface MetadataActions {
  setSupportMetadata: (metadata: SupportMetadata) => void;
  reset: () => void;
}

type MetadataStore = MetadataState & MetadataActions;

const initialState: MetadataState = {
  supportMetadata: undefined,
};

export const useMetadataStore = create<MetadataStore>()(
  devtools(
    persist(
      (set) => ({
        ...initialState,
        setSupportMetadata: (supportMetadata) => set({ supportMetadata }),
        reset: () => set(initialState),
      }),
      {
        name: `${process.env.NEXT_PUBLIC_APP_NAME}-metadata-store`,
        storage: createJSONStorage(() => sessionStorage),
        partialize: ({ supportMetadata }) => ({ supportMetadata }),
      }
    ),
    { name: 'metadata-store', enabled: __DEV__ }
  )
);
