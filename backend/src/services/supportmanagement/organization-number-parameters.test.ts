import { describe, expect, it } from 'vitest';

import { mockCitizenPartyId, mockOrganizationNumberDigits, mockOrganizationPartyId, mockPersonNumberShort } from '@/tests/helpers/mock-data';

import { withoutOrganizationNumberParameters } from './organization-number-parameters';

const company = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY', role: 'PRIMARY' };

describe('withoutOrganizationNumberParameters', () => {
  it.each([
    ["a company's own number", mockOrganizationNumberDigits],
    ["a sole trader's personal number", mockPersonNumberShort],
  ])('removes a saved organizationNumber parameter holding %s, keeping the other parameters', (_holding, number) => {
    const other = { key: 'other', values: ['kept'] };

    const [saved] = withoutOrganizationNumberParameters([{ ...company, parameters: [{ key: 'organizationNumber', values: [number] }, other] }]);

    expect(saved).toEqual({ ...company, parameters: [other] });
  });

  it.each([
    ['a company without parameters', company],
    ['a company with other parameters', { ...company, parameters: [{ key: 'other', values: ['kept'] }] }],
    ['a person', { externalId: mockCitizenPartyId, externalIdType: 'PRIVATE' }],
  ])('leaves %s as it is', (_kind, stakeholder) => {
    expect(withoutOrganizationNumberParameters([stakeholder])).toEqual([stakeholder]);
  });
});
