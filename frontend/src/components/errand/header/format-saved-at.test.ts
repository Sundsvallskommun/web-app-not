import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { formatSavedAt } from './format-saved-at';

describe('formatSavedAt', () => {
  const now = dayjs('2026-12-02T15:00:00');

  it('gives only the time for today', () => {
    expect(formatSavedAt('2026-12-02T14:16:00', now)).toBe('14.16');
  });

  it('gives the date and time for an earlier day', () => {
    expect(formatSavedAt('2026-11-23T08:50:00', now)).toBe('2026-11-23 08.50');
  });
});
