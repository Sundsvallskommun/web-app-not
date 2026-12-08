import { describe, expect, it } from 'vitest';

import {
  mockInvalidPersonNumber,
  mockOrganizationNumber,
  mockOrganizationNumberDigits,
  mockPersonNumber,
  mockPersonNumberShort,
} from '@/tests/helpers/mock-data';

import { isPersonNumber } from './person-number';

describe('isPersonNumber', () => {
  it.each([
    ['ten digits', mockPersonNumberShort],
    ['twelve digits', mockPersonNumber],
    ['ten digits with a dash', `${mockPersonNumberShort.slice(0, 6)}-${mockPersonNumberShort.slice(6)}`],
    ['twelve digits with a dash', `${mockPersonNumber.slice(0, 8)}-${mockPersonNumber.slice(8)}`],
  ])('accepts a personal number in %s', (_form, value) => {
    expect(isPersonNumber(value)).toBe(true);
  });

  it.each([
    ["a company's organization number", mockOrganizationNumberDigits],
    ["a company's organization number with a dash", mockOrganizationNumber],
    ['a wrong check digit', mockInvalidPersonNumber],
    ['twelve digits not starting with 19 or 20', `16${mockPersonNumberShort}`],
    ['too few digits', mockPersonNumberShort.slice(1)],
    ['letters', 'abcdefghij'],
  ])('rejects %s', (_kind, value) => {
    expect(isPersonNumber(value)).toBe(false);
  });
});
