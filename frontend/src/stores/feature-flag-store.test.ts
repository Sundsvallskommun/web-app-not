import { beforeEach, describe, expect, it } from 'vitest';

import { useFeatureFlagStore } from './feature-flag-store';

describe('useFeatureFlagStore', () => {
  beforeEach(() => {
    useFeatureFlagStore.getState().reset();
  });

  it('treats unknown flags as disabled', () => {
    useFeatureFlagStore.getState().setFlags({ useBilling: true, useFacilities: false });

    expect(useFeatureFlagStore.getState().isEnabled('useBilling')).toBe(true);
    expect(useFeatureFlagStore.getState().isEnabled('useFacilities')).toBe(false);
    expect(useFeatureFlagStore.getState().isEnabled('useSomethingElse')).toBe(false);
  });

  it('forgets the flags on reset', () => {
    useFeatureFlagStore.getState().setFlags({ useBilling: true });
    useFeatureFlagStore.getState().setLoaded(true);

    useFeatureFlagStore.getState().reset();

    expect(useFeatureFlagStore.getState()).toMatchObject({ flags: {}, loaded: false });
  });
});
