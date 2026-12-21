import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { dashboardDate, partOfDay } from './greeting';

describe('partOfDay', () => {
  it.each([
    ['00:00', 'morning'],
    ['09:59', 'morning'],
    ['10:00', 'day'],
    ['17:59', 'day'],
    ['18:00', 'evening'],
    ['23:59', 'evening'],
  ])('at %s is %s', (time, expected) => {
    expect(partOfDay(dayjs(`2026-12-08T${time}`))).toBe(expected);
  });
});

describe('dashboardDate', () => {
  it('gives the weekday, day and month in Swedish, whatever the locale', () => {
    expect(dashboardDate(dayjs('2026-12-08T09:00').locale('en'))).toBe('Tisdag 8 december');
  });
});
