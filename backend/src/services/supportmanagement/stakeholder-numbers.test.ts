import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiService from '@/services/api.service';
import { auditPersonLookup } from '@/services/citizen/audit-person-lookup';
import { getPersonNumber } from '@/services/citizen/citizen.service';
import { getOrganizationNumber } from '@/services/legalentity/legal-entity.service';
import {
  mockCitizenPartyId,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumber,
  mockPersonNumberShort,
  mockSecondaryCitizenPartyId,
  mockSupportErrandId,
  mockUser,
} from '@/tests/helpers/mock-data';
import { logger } from '@/utils/logger';

import { withStakeholderNumbers } from './stakeholder-numbers';

vi.mock('@/services/api.service');
vi.mock('@/services/citizen/citizen.service', () => ({ getPersonNumber: vi.fn() }));
vi.mock('@/services/citizen/audit-person-lookup', () => ({ auditPersonLookup: vi.fn() }));
vi.mock('@/services/legalentity/legal-entity.service', () => ({ getOrganizationNumber: vi.fn() }));
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));

const apiService = new ApiService();
const mockedGetPersonNumber = vi.mocked(getPersonNumber);
const mockedGetOrganizationNumber = vi.mocked(getOrganizationNumber);

describe('withStakeholderNumbers', () => {
  beforeEach(() => {
    mockedGetPersonNumber.mockReset();
    mockedGetOrganizationNumber.mockReset();
    vi.mocked(logger.error).mockClear();
    vi.mocked(auditPersonLookup).mockClear();
  });

  it.each([
    ['found', () => mockedGetPersonNumber.mockResolvedValue(mockPersonNumber)],
    ['not found', () => mockedGetPersonNumber.mockResolvedValue(undefined)],
    ['failed', () => mockedGetPersonNumber.mockRejectedValue(new Error('Citizen is down'))],
  ])("audits a person's number looked up on read: %s", async (outcome, arrange) => {
    arrange();

    await withStakeholderNumbers(apiService, { stakeholders: [{ externalId: mockCitizenPartyId, externalIdType: 'PRIVATE' }] }, mockUser);

    expect(auditPersonLookup).toHaveBeenCalledExactlyOnceWith(mockUser, outcome, mockCitizenPartyId);
  });

  it.each([
    ["a sole trader's personal number", mockPersonNumberShort, true],
    ["a company's own number", mockOrganizationNumberDigits, false],
  ])('audits the organization number looked up on read only when it is %s', async (_kind, organizationNumber, audited) => {
    mockedGetOrganizationNumber.mockResolvedValue(organizationNumber);

    await withStakeholderNumbers(apiService, { stakeholders: [{ externalId: mockOrganizationPartyId, externalIdType: 'COMPANY' }] }, mockUser);

    if (audited) {
      expect(auditPersonLookup).toHaveBeenCalledExactlyOnceWith(mockUser, 'found', mockOrganizationPartyId);
    } else {
      expect(auditPersonLookup).not.toHaveBeenCalled();
    }
  });

  it.each(['PRIVATE', 'EMPLOYEE'])('adds the personal number to a %s stakeholder', async externalIdType => {
    mockedGetPersonNumber.mockResolvedValue(mockPersonNumber);
    const stakeholder = { externalId: mockCitizenPartyId, externalIdType, role: 'PRIMARY' };

    const errand = await withStakeholderNumbers(apiService, { id: mockSupportErrandId, stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([{ ...stakeholder, personNumber: mockPersonNumber }]);
    expect(mockedGetPersonNumber).toHaveBeenCalledWith(apiService, mockCitizenPartyId, mockUser);
  });

  it.each([
    ['an unknown type', { externalId: mockOrganizationPartyId, externalIdType: 'UNKNOWN' }],
    ['a stakeholder without externalId', { externalIdType: 'PRIVATE', firstName: 'Anna' }],
    ['an externalId that is not a party id', { externalId: '../metadata', externalIdType: 'PRIVATE' }],
  ])('leaves %s as it is, without asking Citizen', async (_kind, stakeholder) => {
    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([stakeholder]);
    expect(mockedGetPersonNumber).not.toHaveBeenCalled();
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it("adds a company's saved organization number, without asking LegalEntity", async () => {
    const stakeholder = {
      externalId: mockOrganizationPartyId,
      externalIdType: 'COMPANY',
      parameters: [{ key: 'organizationNumber', values: [mockOrganizationNumberDigits] }],
    };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([{ ...stakeholder, organizationNumber: mockOrganizationNumberDigits }]);
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it("adds an ENTERPRISE stakeholder's saved organization number, without asking LegalEntity", async () => {
    const stakeholder = {
      externalId: mockOrganizationPartyId,
      externalIdType: 'ENTERPRISE',
      parameters: [{ key: 'organizationNumber', values: [mockOrganizationNumberDigits] }],
    };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([{ ...stakeholder, organizationNumber: mockOrganizationNumberDigits }]);
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it('never shows a saved parameter that is not a company number, and looks the number up instead', async () => {
    mockedGetOrganizationNumber.mockResolvedValue(mockOrganizationNumberDigits);
    const stakeholder = {
      externalId: mockOrganizationPartyId,
      externalIdType: 'COMPANY',
      parameters: [{ key: 'organizationNumber', values: [mockPersonNumberShort] }],
    };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([{ ...stakeholder, organizationNumber: mockOrganizationNumberDigits }]);
    expect(mockedGetOrganizationNumber).toHaveBeenCalledWith(apiService, mockOrganizationPartyId, mockUser);
  });

  it("looks up the organization number of a company that has none saved, such as a sole trader's", async () => {
    mockedGetOrganizationNumber.mockResolvedValue(mockPersonNumberShort);
    const stakeholder = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY', organizationName: 'Firma' };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([{ ...stakeholder, organizationNumber: mockPersonNumberShort }]);
    expect(mockedGetOrganizationNumber).toHaveBeenCalledWith(apiService, mockOrganizationPartyId, mockUser);
  });

  it('logs a failed organization number lookup and leaves that company without one', async () => {
    mockedGetOrganizationNumber.mockRejectedValue(new Error('Unexpected organization number'));
    const stakeholder = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY' };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([stakeholder]);
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining(`organization number of party ${mockOrganizationPartyId}`));
  });

  it('leaves a company without an organization number when LegalEntity knows of none', async () => {
    mockedGetOrganizationNumber.mockResolvedValue(undefined);
    const stakeholder = { externalId: mockOrganizationPartyId, externalIdType: 'COMPANY' };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([stakeholder]);
  });

  it('leaves a manually entered company, without party id, as it is', async () => {
    const stakeholder = { externalIdType: 'COMPANY', organizationName: 'Firma' };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([stakeholder]);
    expect(mockedGetOrganizationNumber).not.toHaveBeenCalled();
  });

  it('leaves a stakeholder without a personal number when its lookup fails, and still enriches the others', async () => {
    mockedGetPersonNumber.mockImplementation((_apiService, partyId) =>
      partyId === mockCitizenPartyId ? Promise.reject(new Error('Citizen is down')) : Promise.resolve(mockPersonNumber),
    );
    const failing = { externalId: mockCitizenPartyId, externalIdType: 'PRIVATE' };
    const working = { externalId: mockSecondaryCitizenPartyId, externalIdType: 'PRIVATE' };

    const errand = await withStakeholderNumbers(apiService, { stakeholders: [failing, working] }, mockUser);

    expect(errand.stakeholders).toEqual([failing, { ...working, personNumber: mockPersonNumber }]);
    expect(logger.error).toHaveBeenCalledWith(expect.stringContaining(`personal number of party ${mockCitizenPartyId}`));
  });

  it('returns an errand without stakeholders unchanged', async () => {
    const errand = { id: mockSupportErrandId, stakeholders: [] };

    await expect(withStakeholderNumbers(apiService, errand, mockUser)).resolves.toBe(errand);
  });
});
