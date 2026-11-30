import { ValidateBy } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { luhnCheck } from '@/utils/util';

/** Citizen rejects the 10-digit form with 400 "Invalid format or checksum". */
const PERSON_NUMBER = /^(19|20)\d{10}$/;

const isPersonNumber = (value: unknown): boolean => typeof value === 'string' && PERSON_NUMBER.test(value) && luhnCheck(value.slice(2));

export class PersonNumberDto {
  @ValidateBy({
    name: 'isPersonNumber',
    validator: { validate: isPersonNumber, defaultMessage: () => 'personNumber must be YYYYMMDDNNNN with a valid check digit' },
  })
  @JSONSchema({ type: 'string', pattern: PERSON_NUMBER.source, description: 'Personal number, YYYYMMDDNNNN' })
  personNumber!: string;
}
