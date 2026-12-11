import { beforeEach, describe, expect, it } from 'vitest';

import { envFeatureFlags } from '../config/feature-flags';
import { useFeatureFlagStore } from './feature-flag-store';

describe('useFeatureFlagStore', () => {
  beforeEach(() => {
    useFeatureFlagStore.getState().reset();
  });

  it('starts out with the flags from the env file', () => {
    expect(useFeatureFlagStore.getState().flags).toEqual(envFeatureFlags());
  });

  it('answers whether a flag is enabled', () => {
    useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useActivityLog: true });
    expect(useFeatureFlagStore.getState().isEnabled('useActivityLog')).toBe(true);

    useFeatureFlagStore.getState().setFlags({ ...useFeatureFlagStore.getState().flags, useActivityLog: false });
    expect(useFeatureFlagStore.getState().isEnabled('useActivityLog')).toBe(false);
  });

  it('goes back to the env flags on reset', () => {
    useFeatureFlagStore
      .getState()
      .setFlags({ ...useFeatureFlagStore.getState().flags, useActivityLog: !envFeatureFlags().useActivityLog });

    useFeatureFlagStore.getState().reset();

    expect(useFeatureFlagStore.getState().flags).toEqual(envFeatureFlags());
  });
});
