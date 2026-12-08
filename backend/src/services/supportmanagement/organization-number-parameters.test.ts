import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiService from '@/services/api.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import {
  mockCitizenPartyId,
  mockInvalidOrganizationNumberDigits,
  mockOrganizationNumber,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumber,
  mockPersonNumberShort,
  mockUser,
} from '@/tests/helpers/mock-data';
import { logger } from '@/utils/logger';

import { withOrganizationNumberParameters } from './organization-number-parameters';

vi.mock('@/services/api.service');
vi.mock('@/services/legalentity/legal-entity.service', () => ({ getOrganizationNumber: vi.fn() }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));

const apiService = new ApiService();
const mockedGetOrganizationNumber = vi.mocked(getOrganizationNumber);
const organizationNumberParameter = { key: 'organizationNumber', displayName: 'Organisationsnummer', values: [mockOrganizationNumberDigits] };
const company = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY', role: 'PRIMARY' };

describe('withOrganizationNumberParameters', () => {
  beforeEach(() => {
    mockedGetOrganizationNumber.mockReset();
    vi.mocked(logger.error).mockClear();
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

  it.each([
    ['a personal number', [mockPersonNumberShort]],
    ['a company number followed by a personal number', [mockOrganizationNumberDigits, mockPersonNumberShort]],
  ])('never saves a parameter holding %s, even when LegalEntity cannot be asked', async (_holding, values) => {
    mockedGetOrganizationNumber.mockRejectedValue(new Error('down'));
    const other = { key: 'other', values: ['kept'] };

    const [saved] = await withOrganizationNumberParameters(
      apiService,
      [{ ...company, parameters: [other, { key: 'organizationNumber', values }] }],
      mockUser,
    );

    expect(saved?.parameters).toEqual([other]);
  });

  it.each([
    ['a company entered by hand', { externalIdType: 'COMPANY', organizationName: 'Föreningen' }],
    ['a company whose externalId is not a party id', { externalId: '../metadata', externalIdType: 'COMPANY' }],
  ])('never saves a personal number in the parameter of %s', async (_kind, stakeholder) => {
    const [saved] = await withOrganizationNumberParameters(
      apiService,
      [{ ...stakeholder, parameters: [{ key: 'organizationNumber', values: [mockPersonNumber] }] }],
      mockUser,
    );

    expect(saved).toEqual({ ...stakeholder, parameters: [] });
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it('saves the stakeholder as it was sent, and logs it, when LegalEntity cannot be asked', async () => {
    mockedGetOrganizationNumber.mockRejectedValue(new Error('down'));

    await expect(withOrganizationNumberParameters(apiService, [company], mockUser)).resolves.toEqual([company]);
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining(`organization number of party ${mockOrganizationPartyId}`));
  });

  it.each([
    ['ten digits', mockPersonNumberShort],
    ['twelve digits', mockPersonNumber],
  ])(
    'tells a sole trader by the personal number sent back in %s: no lookup, no parameter, and the number dropped',
    async (_form, organizationNumber) => {
      const [saved] = await withOrganizationNumberParameters(apiService, [{ ...company, organizationNumber }], mockUser);

      expect(saved).toEqual({ ...company, parameters: [] });
      expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
    },
  );

  it.each([
    ['without a dash', mockOrganizationNumberDigits],
    ['with a dash', mockOrganizationNumber],
  ])("sets a company's parameter from the number sent back %s, without asking LegalEntity", async (_form, organizationNumber) => {
    const other = { key: 'other', values: ['kept'] };

    const [saved] = await withOrganizationNumberParameters(apiService, [{ ...company, parameters: [other], organizationNumber }], mockUser);

    expect(saved).toEqual({ ...company, parameters: [other, organizationNumberParameter] });
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it('looks the number up when the one sent back is neither a company number nor a personal number', async () => {
    mockedGetOrganizationNumber.mockResolvedValue(mockOrganizationNumberDigits);

    const [saved] = await withOrganizationNumberParameters(
      apiService,
      [{ ...company, organizationNumber: mockInvalidOrganizationNumberDigits }],
      mockUser,
    );

    expect(saved).toEqual({ ...company, parameters: [organizationNumberParameter] });
    expect(mockedGetOrganizationNumber).toHaveBeenCalledWith(apiService, mockOrganizationPartyId, mockUser);
  });

  it.each([
    ['a person', { externalId: mockCitizenPartyId, externalIdType: 'PRIVATE' }],
    ['a company entered by hand', { externalIdType: 'COMPANY', organizationName: 'Föreningen' }],
  ])('never passes on the organizationNumber sent back for %s', async (_kind, stakeholder) => {
    const [saved] = await withOrganizationNumberParameters(apiService, [{ ...stakeholder, organizationNumber: mockPersonNumberShort }], mockUser);

    expect(saved).toEqual(stakeholder);
  });
});
