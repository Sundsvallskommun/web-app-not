import { describe, expect, it } from 'vitest';

import { commitUrl, formatDeployTime, parseDeployInfo } from './deploy-info';

const COMMIT = '8247844aa1b2c3d4e5f60718293a4b5c6d7e8f90';

describe('parseDeployInfo', () => {
  it('reads the commit, branch and build time', () => {
    expect(parseDeployInfo({ commit: COMMIT, branch: 'develop', builtAt: '2026-12-14T09:03:00Z' })).toEqual({
      commit: COMMIT,
      branch: 'develop',
      builtAt: '2026-12-14T09:03:00Z',
    });
  });

  it('keeps the info without a branch', () => {
    expect(parseDeployInfo({ commit: COMMIT, branch: undefined, builtAt: '2026-12-14T09:03:00Z' })?.branch).toBe('');
  });

  it('has no info for a build the pipeline gave no commit, such as yarn dev or CI', () => {
    expect(parseDeployInfo({ commit: undefined, branch: undefined, builtAt: undefined })).toBeNull();
    expect(parseDeployInfo({ commit: '', branch: '', builtAt: '2026-12-14T09:03:00Z' })).toBeNull();
  });
});

describe('formatDeployTime', () => {
  it('shows the UTC build time in Swedish time, winter and summer', () => {
    expect(formatDeployTime('2026-12-14T09:03:00Z')).toBe('2026-12-14, 10.03');
    expect(formatDeployTime('2026-06-30T22:15:00Z')).toBe('2026-07-01, 00.15');
  });
});

describe('commitUrl', () => {
  it('links to the commit on GitHub', () => {
    expect(commitUrl(COMMIT)).toBe(`https://github.com/Sundsvallskommun/web-app-not/commit/${COMMIT}`);
  });
});
