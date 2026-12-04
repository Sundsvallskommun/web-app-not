import { ErrandCounts } from '@services/supportmanagement/errand-count-service';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { createJSONStorage, devtools, persist } from 'zustand/middleware';

interface UiState {
  sideNavOpen: boolean;
  /** In memory only, so the side nav keeps its counts between pages. */
  errandCounts: ErrandCounts;
  /** In memory only: it may hold a personal number, so it stays out of the URL and the browser's storage. */
  errandSearch: string;
  /** The latest errand list's URL query, so the side nav keeps its filters when switching list. */
  errandListQuery: string;
}

interface UiActions {
  toggleSideNav: () => void;
  setErrandCounts: (errandCounts: ErrandCounts) => void;
  setErrandSearch: (errandSearch: string) => void;
  setErrandListQuery: (errandListQuery: string) => void;
}

type UiStore = UiState & UiActions;

/** `sideNavOpen` is kept in localStorage. Hydration is skipped so the server and first client render agree; call `persist.rehydrate()` after mount. */
export const useUiStore = create<UiStore>()(
  devtools(
    persist(
      (set) => ({
        sideNavOpen: true,
        errandCounts: {},
        errandSearch: '',
        errandListQuery: '',
        toggleSideNav: () => set((state) => ({ sideNavOpen: !state.sideNavOpen })),
        setErrandCounts: (errandCounts) => set({ errandCounts }),
        setErrandSearch: (errandSearch) => set({ errandSearch }),
        setErrandListQuery: (errandListQuery) => set({ errandListQuery }),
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
