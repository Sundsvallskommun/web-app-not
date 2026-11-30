import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiService from '@/services/api.service';
import { getPersonNumber } from '@/services/citizen/citizen.service';
import {
  mockCitizenPartyId,
  mockOrganizationPartyId,
  mockPersonNumber,
  mockSecondaryCitizenPartyId,
  mockSupportErrandId,
  mockUser,
} from '@/tests/helpers/mock-data';

import { withStakeholderPersonNumbers } from './stakeholder-person-numbers';

vi.mock('@/services/api.service');
vi.mock('@/services/citizen/citizen.service', () => ({ getPersonNumber: vi.fn() }));

const apiService = new ApiService();
const mockedGetPersonNumber = vi.mocked(getPersonNumber);

describe('withStakeholderPersonNumbers', () => {
  beforeEach(() => {
    mockedGetPersonNumber.mockReset();
  });

  it.each(['PRIVATE', 'EMPLOYEE'])('adds the personal number to a %s stakeholder', async externalIdType => {
    mockedGetPersonNumber.mockResolvedValue(mockPersonNumber);
    const stakeholder = { externalId: mockCitizenPartyId, externalIdType, role: 'PRIMARY' };

    const errand = await withStakeholderPersonNumbers(apiService, { id: mockSupportErrandId, stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([{ ...stakeholder, personNumber: mockPersonNumber }]);
    expect(mockedGetPersonNumber).toHaveBeenCalledWith(apiService, mockCitizenPartyId, mockUser);
  });

  it.each([
    ['an organization', { externalId: mockOrganizationPartyId, externalIdType: 'ENTERPRISE' }],
    ['a stakeholder without externalId', { externalIdType: 'PRIVATE', firstName: 'Anna' }],
    ['an externalId that is not a party id', { externalId: '../metadata', externalIdType: 'PRIVATE' }],
  ])('leaves %s as it is, without asking Citizen', async (_kind, stakeholder) => {
    const errand = await withStakeholderPersonNumbers(apiService, { stakeholders: [stakeholder] }, mockUser);

    expect(errand.stakeholders).toEqual([stakeholder]);
    expect(mockedGetPersonNumber).not.toHaveBeenCalled();
  });

  it('leaves a stakeholder without a personal number when its lookup fails, and still enriches the others', async () => {
    mockedGetPersonNumber.mockImplementation((_apiService, partyId) =>
      partyId === mockCitizenPartyId ? Promise.reject(new Error('Citizen is down')) : Promise.resolve(mockPersonNumber),
    );
    const failing = { externalId: mockCitizenPartyId, externalIdType: 'PRIVATE' };
    const working = { externalId: mockSecondaryCitizenPartyId, externalIdType: 'PRIVATE' };

    const errand = await withStakeholderPersonNumbers(apiService, { stakeholders: [failing, working] }, mockUser);

    expect(errand.stakeholders).toEqual([failing, { ...working, personNumber: mockPersonNumber }]);
  });

  it('returns an errand without stakeholders unchanged', async () => {
    const errand = { id: mockSupportErrandId, stakeholders: [] };

    await expect(withStakeholderPersonNumbers(apiService, errand, mockUser)).resolves.toBe(errand);
  });
});
