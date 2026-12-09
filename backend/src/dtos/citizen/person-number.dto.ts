import { ValidateBy } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { isPersonNumber } from '@/utils/person-number';

/** Citizen rejects the 10-digit form with 400 "Invalid format or checksum". */
const PERSON_NUMBER = /^(19|20)\d{10}$/;

const isTwelveDigitPersonNumber = (value: unknown): boolean => typeof value === 'string' && PERSON_NUMBER.test(value) && isPersonNumber(value);

export class PersonNumberDto {
  @ValidateBy({
    name: 'isPersonNumber',
    validator: { validate: isTwelveDigitPersonNumber, defaultMessage: () => 'personNumber must be YYYYMMDDNNNN with a valid check digit' },
  })
  @JSONSchema({ type: 'string', pattern: PERSON_NUMBER.source, description: 'Personal number, YYYYMMDDNNNN' })
  personNumber!: string;
}
