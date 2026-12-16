import { describe, expect, it } from 'vitest';

import { formatDateTime } from './format-date-time';

describe('formatDateTime', () => {
  it('gives the day, the month in short, the year and the time', () => {
    // Without an offset, so that it is read as local time wherever the test runs.
    expect(formatDateTime('2026-12-15T09:05:00')).toBe('15 Dec 2026, 09.05');
  });
});
