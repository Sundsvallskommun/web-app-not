import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { handlingDaysOf } from './handling-days';

describe('handlingDaysOf', () => {
  const now = dayjs('2026-12-03T09:00:00');

  it('counts calendar days from registration until today', () => {
    expect(handlingDaysOf({ created: '2026-11-28T23:30:00', status: 'ONGOING' }, now)).toBe(5);
  });

  it('is zero on the day the errand was registered', () => {
    expect(handlingDaysOf({ created: '2026-12-03T08:00:00' }, now)).toBe(0);
  });

  it('stops counting when a closed errand was last modified', () => {
    expect(
      handlingDaysOf({ created: '2026-11-01T10:00:00', modified: '2026-11-11T10:00:00', status: 'SOLVED' }, now)
    ).toBe(10);
  });

  it('keeps counting for an open errand that was modified', () => {
    expect(
      handlingDaysOf({ created: '2026-11-01T10:00:00', modified: '2026-11-11T10:00:00', status: 'ONGOING' }, now)
    ).toBe(32);
  });

  it('gives nothing for an errand without a registration time', () => {
    expect(handlingDaysOf({}, now)).toBeUndefined();
  });
});
