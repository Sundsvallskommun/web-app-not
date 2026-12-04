import { describe, expect, it } from 'vitest';

import { redactUrl } from './redact-url';

describe('redactUrl', () => {
  it('leaves a url without sensitive parameters as it is', () => {
    expect(redactUrl('/api/supportmanagement/errands')).toBe('/api/supportmanagement/errands');
    expect(redactUrl('/api/supportmanagement/errands?page=0&sort=touched%2Cdesc')).toBe('/api/supportmanagement/errands?page=0&sort=touched%2Cdesc');
  });

  it('hides the search text and keeps the other parameters', () => {
    expect(redactUrl('/api/supportmanagement/errands?page=0&query=199001012385&size=12')).toBe(
      '/api/supportmanagement/errands?page=0&query=redacted&size=12',
    );
  });

  it('hides all of a search text holding a question mark, and repeated ones', () => {
    expect(redactUrl('/api/errands?query=a?199001012385&query=b')).toBe('/api/errands?query=redacted');
  });
});
