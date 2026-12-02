import { describe, expect, it } from 'vitest';

import { serverApiUrl } from './server-api-url';

const publicApiUrl = 'https://example.test/NOT/api';

describe('serverApiUrl', () => {
  it('prefers INTERNAL_API_URL when set', () => {
    expect(serverApiUrl({ INTERNAL_API_URL: 'http://backend:3000/api' }, publicApiUrl)).toBe('http://backend:3000/api');
  });

  it('falls back to the public API URL when INTERNAL_API_URL is unset or blank', () => {
    expect(serverApiUrl({}, publicApiUrl)).toBe(publicApiUrl);
    expect(serverApiUrl({ INTERNAL_API_URL: '  ' }, publicApiUrl)).toBe(publicApiUrl);
  });

  it('strips trailing slashes', () => {
    expect(serverApiUrl({ INTERNAL_API_URL: 'http://backend:3000/api/' }, publicApiUrl)).toBe(
      'http://backend:3000/api'
    );
  });
});
