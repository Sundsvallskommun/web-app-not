import { afterEach, describe, expect, it, vi } from 'vitest';

import { appPathOf, appURL, currentAppPath } from './app-url';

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

describe('appPathOf', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it.each([
    ['/NOT/arende/NOT-11122333', '/arende/NOT-11122333'],
    ['/NOT', '/'],
    ['/NOTHING', undefined],
    ['/other-app', undefined],
  ])('with basePath /NOT, gives %s as %s', (pathname, expected) => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    expect(appPathOf(pathname)).toBe(expected);
  });

  it('keeps the path without a basePath', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '');
    expect(appPathOf('/arenden')).toBe('/arenden');
  });
});

describe('currentAppPath', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    globalThis.history.replaceState(null, '', '/');
  });

  it.each([
    ['/NOT/arende/NOT-11122333', '/arende/NOT-11122333'],
    ['/NOT', '/'],
    ['/NOTHING', '/NOTHING'],
  ])('with basePath /NOT, gives %s as %s', (pathname, expected) => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '/NOT');
    globalThis.history.replaceState(null, '', pathname);
    expect(currentAppPath()).toBe(expected);
  });

  it('works without a basePath', () => {
    vi.stubEnv('NEXT_PUBLIC_BASE_PATH', '');
    globalThis.history.replaceState(null, '', '/oversikt');
    expect(currentAppPath()).toBe('/oversikt');
  });
});
