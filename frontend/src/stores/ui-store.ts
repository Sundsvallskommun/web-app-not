import { ErrandCounts } from '@services/supportmanagement/errand-count-service';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { createJSONStorage, devtools, persist } from 'zustand/middleware';

interface UiState {
  sideNavOpen: boolean;
  /** In memory only, so the side nav keeps its counts between pages. */
  errandCounts: ErrandCounts;
}

interface UiActions {
  toggleSideNav: () => void;
  setErrandCounts: (errandCounts: ErrandCounts) => void;
}

type UiStore = UiState & UiActions;

/** `sideNavOpen` is kept in localStorage. Hydration is skipped so the server and first client render agree; call `persist.rehydrate()` after mount. */
export const useUiStore = create<UiStore>()(
  devtools(
    persist(
      (set) => ({
        sideNavOpen: true,
        errandCounts: {},
        toggleSideNav: () => set((state) => ({ sideNavOpen: !state.sideNavOpen })),
        setErrandCounts: (errandCounts) => set({ errandCounts }),
      }),
      {
        name: `${process.env.NEXT_PUBLIC_APP_NAME}-ui-store`,
        storage: createJSONStorage(() => localStorage),
        partialize: ({ sideNavOpen }) => ({ sideNavOpen }),
        skipHydration: true,
      }
    ),
    { name: 'ui-store', enabled: __DEV__ }
  )
);
