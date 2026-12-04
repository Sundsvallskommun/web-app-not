import { describe, expect, it } from 'vitest';

import { parseFeatureFlags } from './feature-flags';

describe('parseFeatureFlags', () => {
  it('turns a flag on only for "true", in any case and spacing', () => {
    expect(parseFeatureFlags({ useActivityLog: 'true' })).toEqual({ useActivityLog: true });
    expect(parseFeatureFlags({ useActivityLog: ' TRUE ' })).toEqual({ useActivityLog: true });
  });

  it('leaves a flag off when it is unset, false or anything else', () => {
    expect(parseFeatureFlags({ useActivityLog: undefined })).toEqual({ useActivityLog: false });
    expect(parseFeatureFlags({ useActivityLog: 'false' })).toEqual({ useActivityLog: false });
    expect(parseFeatureFlags({ useActivityLog: '' })).toEqual({ useActivityLog: false });
  });

  it('leaves a flag off when its build placeholder was never replaced', () => {
    expect(parseFeatureFlags({ useActivityLog: 'NEXT_PUBLIC_USE_ACTIVITY_LOG_PLACEHOLDER' })).toEqual({
      useActivityLog: false,
    });
  });
});
