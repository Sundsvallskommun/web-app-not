import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiService from '@/services/api.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import {
  mockCitizenPartyId,
  mockInvalidOrganizationNumberDigits,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumberShort,
  mockUser,
} from '@/tests/helpers/mock-data';

import { withOrganizationNumberParameters } from './organization-number-parameters';

vi.mock('@/services/api.service');
vi.mock('@/services/legalentity/legal-entity.service', () => ({ getOrganizationNumber: vi.fn() }));

const apiService = new ApiService();
const mockedGetOrganizationNumber = vi.mocked(getOrganizationNumber);
const organizationNumberParameter = { key: 'organizationNumber', displayName: 'Organisationsnummer', values: [mockOrganizationNumberDigits] };
const company = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY', role: 'PRIMARY' };

describe('withOrganizationNumberParameters', () => {
  beforeEach(() => {
    mockedGetOrganizationNumber.mockReset();
  });

  it("keeps a company's organization number already sent, without asking LegalEntity", async () => {
    const stakeholder = { ...company, parameters: [organizationNumberParameter] };

    await expect(withOrganizationNumberParameters(apiService, [stakeholder], mockUser)).resolves.toEqual([stakeholder]);
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it.each([
    ['none', []],
    ['one with a wrong check digit', [{ key: 'organizationNumber', values: [mockInvalidOrganizationNumberDigits] }]],
  ])("sets a company's organization number from LegalEntity when %s is sent, keeping its other parameters", async (_sent, parameters) => {
    mockedGetOrganizationNumber.mockResolvedValue(mockOrganizationNumberDigits);
    const other = { key: 'other', values: ['kept'] };

    const [saved] = await withOrganizationNumberParameters(apiService, [{ ...company, parameters: [other, ...parameters] }], mockUser);

    expect(saved?.parameters).toEqual([other, organizationNumberParameter]);
    expect(mockedGetOrganizationNumber).toHaveBeenCalledWith(apiService, mockOrganizationPartyId, mockUser);
  });

  it('sets the organization number of an ENTERPRISE stakeholder from LegalEntity', async () => {
    mockedGetOrganizationNumber.mockResolvedValue(mockOrganizationNumberDigits);

    const [saved] = await withOrganizationNumberParameters(apiService, [{ ...company, externalIdType: 'ENTERPRISE' }], mockUser);

    expect(saved?.parameters).toEqual([organizationNumberParameter]);
  });

  it("never saves a sole trader's organization number, which is the owner's personal number", async () => {
    mockedGetOrganizationNumber.mockResolvedValue(mockPersonNumberShort);

    const [saved] = await withOrganizationNumberParameters(
      apiService,
      [{ ...company, parameters: [{ key: 'organizationNumber', values: [mockPersonNumberShort] }] }],
      mockUser,
    );

    expect(saved?.parameters).toEqual([]);
  });

  it('leaves a company LegalEntity does not know of as it was sent', async () => {
    mockedGetOrganizationNumber.mockResolvedValue(undefined);
    const stakeholder = { ...company, parameters: [organizationNumberParameter] };

    await expect(withOrganizationNumberParameters(apiService, [stakeholder], mockUser)).resolves.toEqual([stakeholder]);
  });

  it.each([
    ['a person', { externalId: mockCitizenPartyId, externalIdType: 'PRIVATE' }],
    ['a company entered by hand', { externalIdType: 'COMPANY', organizationName: 'Föreningen' }],
    ['a company whose externalId is not a party id', { externalId: '../metadata', externalIdType: 'COMPANY' }],
  ])('leaves %s as it is, without asking LegalEntity', async (_kind, stakeholder) => {
    await expect(withOrganizationNumberParameters(apiService, [stakeholder], mockUser)).resolves.toEqual([stakeholder]);
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it('fails the save when LegalEntity cannot be asked', async () => {
    mockedGetOrganizationNumber.mockRejectedValue(new Error('down'));

    await expect(withOrganizationNumberParameters(apiService, [company], mockUser)).rejects.toThrow('down');
  });
});
