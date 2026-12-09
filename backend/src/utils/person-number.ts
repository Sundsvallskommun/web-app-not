import { luhnCheck } from '@/utils/util';

/** Ten digits, or twelve with the century; a dash before the last four is allowed. */
const PERSON_NUMBER_FORM = /^(19|20)?\d{6}-?\d{4}$/;

/**
 * Whether this is a personal number: the right form, a valid check digit, and, in its ten-digit form, a third digit of
 * 0 or 1 (a month). A sole trader's organization number is the owner's personal number; a company's has 2 or more.
 */
export const isPersonNumber = (value: string): boolean => {
  if (!PERSON_NUMBER_FORM.test(value)) {
    return false;
  }
  const digits = value.replace('-', '').slice(-10);
  return luhnCheck(digits) && Number(digits[2]) < 2;
};
