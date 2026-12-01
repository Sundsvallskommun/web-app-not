import { describe, expect, it } from 'vitest';

import { isProtectedPath, parseProtectedRoutes } from './protected-routes';

describe('parseProtectedRoutes', () => {
  it('splits, trims and drops empty entries and trailing slashes', () => {
    expect(parseProtectedRoutes(' /oversikt, /arende/ ,,')).toEqual(['/oversikt', '/arende']);
  });

  it('gives no routes for an empty list', () => {
    expect(parseProtectedRoutes('')).toEqual([]);
  });
});

describe('isProtectedPath', () => {
  const routes = ['/oversikt', '/arende'];

  it.each(['/oversikt', '/arende', '/arende/NOT-11122333', '/arende/NOT-11122333/'])('protects %s', (pathname) => {
    expect(isProtectedPath(pathname, routes)).toBe(true);
  });

  it.each(['/', '/login', '/arendelista', '/over'])('leaves %s open', (pathname) => {
    expect(isProtectedPath(pathname, routes)).toBe(false);
  });
});
