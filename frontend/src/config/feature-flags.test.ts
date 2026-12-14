import { describe, expect, it } from 'vitest';

import { type FeatureFlag, parseFeatureFlags } from './feature-flags';

/** Every flag unset, with the given ones set: the tests look at the activity log flag. */
const env = (values: Partial<Record<FeatureFlag, string>>): Record<FeatureFlag, string | undefined> => ({
  useActivityLog: undefined,
  useMap: undefined,
  useDeployInfo: undefined,
  ...values,
});

describe('parseFeatureFlags', () => {
  it('turns a flag on only for "true", in any case and spacing', () => {
    expect(parseFeatureFlags(env({ useActivityLog: 'true' }))).toEqual({
      useActivityLog: true,
      useMap: false,
      useDeployInfo: false,
    });
    expect(parseFeatureFlags(env({ useActivityLog: ' TRUE ' }))).toEqual({
      useActivityLog: true,
      useMap: false,
      useDeployInfo: false,
    });
  });

  it('leaves a flag off when it is unset, false or anything else', () => {
    expect(parseFeatureFlags(env({}))).toEqual({ useActivityLog: false, useMap: false, useDeployInfo: false });
    expect(parseFeatureFlags(env({ useActivityLog: 'false' }))).toEqual({
      useActivityLog: false,
      useMap: false,
      useDeployInfo: false,
    });
    expect(parseFeatureFlags(env({ useActivityLog: '' }))).toEqual({
      useActivityLog: false,
      useMap: false,
      useDeployInfo: false,
    });
  });

  it('leaves a flag off when its build placeholder was never replaced', () => {
    expect(parseFeatureFlags(env({ useActivityLog: 'NEXT_PUBLIC_USE_ACTIVITY_LOG_PLACEHOLDER' }))).toEqual({
      useActivityLog: false,
      useMap: false,
      useDeployInfo: false,
    });
  });
});
