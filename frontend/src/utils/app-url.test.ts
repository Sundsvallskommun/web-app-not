import { afterEach, describe, expect, it, vi } from 'vitest';

import { appURL, currentAppPath } from './app-url';

describe('appURL', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('returns origin plus basePath without a path', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    expect(appURL()).toBe(`${globalThis.location.origin}/NOT`);
  });

  it('keeps the basePath when a path is given', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    expect(appURL('/sv/errands')).toBe(`${globalThis.location.origin}/NOT/sv/errands`);
  });

  it('works without a basePath', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '');
    expect(appURL('/login')).toBe(`${globalThis.location.origin}/login`);
  });
});

describe('currentAppPath', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis.history.replaceState(null, '', '/');
  });

  it('strips the basePath', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    globalThis.history.replaceState(null, '', '/NOT/arende/NOT-11122333');
    expect(currentAppPath()).toBe('/arende/NOT-11122333');
  });

  it('gives / for the basePath itself', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    globalThis.history.replaceState(null, '', '/NOT');
    expect(currentAppPath()).toBe('/');
  });

  it('leaves a path that merely starts like the basePath alone', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    globalThis.history.replaceState(null, '', '/NOTHING');
    expect(currentAppPath()).toBe('/NOTHING');
  });

  it('works without a basePath', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '');
    globalThis.history.replaceState(null, '', '/oversikt');
    expect(currentAppPath()).toBe('/oversikt');
  });
});
