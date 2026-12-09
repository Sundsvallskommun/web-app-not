import { ValidateBy } from 'class-validator';
import { JSONSchema } from 'class-validator-jsonschema';

import { luhnCheck } from '@/utils/util';

/**
 * Ten digits, or twelve for a sole trader: a sole trader's organization number is the owner's personal number,
 * which may be written with its century.
 */
const ORGANIZATION_NUMBER = /^((19|20)\d{6}|\d{6})-?\d{4}$/;

const isOrganizationNumber = (value: unknown): boolean =>
  typeof value === 'string' && ORGANIZATION_NUMBER.test(value) && luhnCheck(value.replace('-', '').slice(-10));

export class OrganizationNumberDto {
  @ValidateBy({
    name: 'isOrganizationNumber',
    validator: {
      validate: isOrganizationNumber,
      defaultMessage: () => 'organizationNumber must be NNNNNN-NNNN, NNNNNNNNNN or, for a sole trader, YYYYMMDD-NNNN, with a valid check digit',
    },
  })
  @JSONSchema({
    type: 'string',
    pattern: ORGANIZATION_NUMBER.source,
    description: "Organization number, NNNNNN-NNNN or NNNNNNNNNN; a sole trader's may also be YYYYMMDD-NNNN or YYYYMMDDNNNN",
  })
  organizationNumber!: string;
}
