import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

type FeatureFlags = Record<string, boolean>;

interface FeatureFlagState {
  flags: FeatureFlags;
  /** True once the runtime feature flags have been fetched (or the fetch failed), i.e. `flags` holds its final values. */
  loaded: boolean;
}

interface FeatureFlagActions {
  setFlags: (flags: FeatureFlags) => void;
  setLoaded: (loaded: boolean) => void;
  isEnabled: (flag: string) => boolean;
  reset: () => void;
}

type FeatureFlagStore = FeatureFlagState & FeatureFlagActions;

const initialState: FeatureFlagState = {
  flags: {},
  loaded: false,
};

/**
 * Scaffolding: NOT's backend does not expose feature flags yet.
 * @public
 */
export const useFeatureFlagStore = create<FeatureFlagStore>()(
  devtools(
    (set, get) => ({
      ...initialState,
      setFlags: (flags) => {
        set({ flags });
      },
      setLoaded: (loaded) => {
        set({ loaded });
      },
      isEnabled: (flag) => get().flags[flag] ?? false,
      reset: () => {
        set(initialState);
      },
    }),
    { name: 'feature-flag-store', enabled: __DEV__ }
  )
);
