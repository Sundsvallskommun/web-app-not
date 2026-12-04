import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

import { envFeatureFlags, FeatureFlag, FeatureFlags } from '../config/feature-flags';

interface FeatureFlagState {
  flags: FeatureFlags;
}

interface FeatureFlagActions {
  setFlags: (flags: FeatureFlags) => void;
  isEnabled: (flag: FeatureFlag) => boolean;
  reset: () => void;
}

type FeatureFlagStore = FeatureFlagState & FeatureFlagActions;

/** Starts out with the flags from the frontend env file; see config/feature-flags.ts. */
const initialState = (): FeatureFlagState => ({ flags: envFeatureFlags() });

export const useFeatureFlagStore = create<FeatureFlagStore>()(
  devtools(
    (set, get) => ({
      ...initialState(),
      setFlags: (flags) => {
        set({ flags });
      },
      isEnabled: (flag) => get().flags[flag],
      reset: () => {
        set(initialState());
      },
    }),
    { name: 'feature-flag-store', enabled: __DEV__ }
  )
);
