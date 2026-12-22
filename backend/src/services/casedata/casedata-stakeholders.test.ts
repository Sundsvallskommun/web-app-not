import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiService from '@/services/api.service';
import { auditPersonLookup } from '@/services/citizen/audit-person-lookup';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import {
  mockEmail,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumberShort,
  mockPhoneNumber,
  mockUser,
} from '@/tests/helpers/mock-data';

import { toCasedataStakeholders } from './casedata-stakeholders';

vi.mock('@/services/api.service');
vi.mock('@/services/citizen/audit-person-lookup', () => ({ auditPersonLookup: vi.fn() }));
vi.mock('@/services/legalentity/legal-entity.service', () => ({ getOrganizationNumber: vi.fn() }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));

const apiService = new ApiService();
const mockedGetOrganizationNumber = vi.mocked(getOrganizationNumber);
const dashedOrganizationNumber = `${mockOrganizationNumberDigits.slice(0, 6)}-${mockOrganizationNumberDigits.slice(6)}`;
const company = { role: 'CONTACT', externalIdType: 'COMPANY', externalId: mockOrganizationPartyId, organizationName: 'Bolaget AB' };

describe('toCasedataStakeholders', () => {
  beforeEach(() => {
    mockedGetOrganizationNumber.mockReset();
    vi.mocked(auditPersonLookup).mockClear();
  });

  it.each([
    ["a sole trader's personal number", mockPersonNumberShort, true],
    ["a company's own number", mockOrganizationNumberDigits, false],
  ])('audits the organization number looked up only when it is %s', async (_kind, organizationNumber, audited) => {
    mockedGetOrganizationNumber.mockResolvedValue(organizationNumber);

    const [stakeholder] = await toCasedataStakeholders(apiService, [company], mockUser);

    if (audited) {
      expect(auditPersonLookup).toHaveBeenCalledExactlyOnceWith(mockUser, 'found', mockOrganizationPartyId);
      expect(stakeholder).not.toHaveProperty('organizationNumber');
    } else {
      expect(auditPersonLookup).not.toHaveBeenCalled();
      expect(stakeholder).toMatchObject({ organizationNumber: dashedOrganizationNumber });
    }
  });

  it('sends an organization saved without a type as an organization, with the number from its old parameter', async () => {
    const saved = {
      role: 'CONTACT',
      organizationName: 'Bolaget AB',
      parameters: [{ key: 'organizationNumber', values: [mockOrganizationNumberDigits] }],
    };

    const [stakeholder] = await toCasedataStakeholders(apiService, [saved], mockUser);

    expect(stakeholder).toEqual({
      type: 'ORGANIZATION',
      roles: ['CONTACT_PERSON'],
      organizationName: 'Bolaget AB',
      organizationNumber: dashedOrganizationNumber,
      addresses: [],
      contactInformation: [],
    });
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it("leaves out a sole trader's personal number saved in the old parameter", async () => {
    const saved = { organizationName: 'Enskild firma', parameters: [{ key: 'organizationNumber', values: [mockPersonNumberShort] }] };

    const [stakeholder] = await toCasedataStakeholders(apiService, [saved], mockUser);

    expect(stakeholder).toMatchObject({ type: 'ORGANIZATION', organizationName: 'Enskild firma' });
    expect(stakeholder).not.toHaveProperty('organizationNumber');
  });

  it("sends contact channels saved in Draken's spelling", async () => {
    const person = {
      role: 'PRIMARY',
      firstName: 'Kim',
      contactChannels: [
        { type: 'Email', value: mockEmail },
        { type: 'Phone', value: mockPhoneNumber },
      ],
    };

    const [stakeholder] = await toCasedataStakeholders(apiService, [person], mockUser);

    expect(stakeholder).toMatchObject({
      type: 'PERSON',
      contactInformation: [
        { contactType: 'EMAIL', value: mockEmail },
        { contactType: 'PHONE', value: mockPhoneNumber },
      ],
    });
  });

  it.each([
    ['postal code and city', { zipCode: '85230', city: 'Sundsvall' }, { postalCode: '85230', city: 'Sundsvall' }],
    ['c/o', { careOf: 'Kim' }, { careOf: 'Kim' }],
  ])('sends an address with only %s, without a street', async (_parts, saved, sent) => {
    const [stakeholder] = await toCasedataStakeholders(apiService, [{ role: 'PRIMARY', ...saved }], mockUser);

    expect(stakeholder?.addresses).toEqual([{ addressCategory: 'POSTAL_ADDRESS', ...sent }]);
  });
});
