import { ValidateBy } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { luhnCheck } from '@/utils/util';

const ORGANIZATION_NUMBER = /^\d{6}-?\d{4}$/;

/**
 * A third digit of 0 or 1 makes it a sole trader's personal number, which Party does not hold as an
 * enterprise: that person is looked up through Citizen instead.
 */
const isOrganizationNumber = (value: unknown): boolean => {
  if (typeof value !== 'string' || !ORGANIZATION_NUMBER.test(value)) {
    return false;
  }
  const digits = value.replace('-', '');
  return Number(digits[2]) >= 2 && luhnCheck(digits);
};

export class OrganizationNumberDto {
  @ValidateBy({
    name: 'isOrganizationNumber',
    validator: {
      validate: isOrganizationNumber,
      defaultMessage: () => 'organizationNumber must be NNNNNN-NNNN or NNNNNNNNNN, third digit 2 or higher, with a valid check digit',
    },
  })
  @JSONSchema({ type: 'string', pattern: ORGANIZATION_NUMBER.source, description: 'Organization number, NNNNNN-NNNN or NNNNNNNNNN' })
  organizationNumber!: string;
}
