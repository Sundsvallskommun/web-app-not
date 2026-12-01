import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HttpException } from '@/exceptions/HttpException';
import ApiService from '@/services/api.service';
import {
  mockMunicipalityId,
  mockOrganizationName,
  mockOrganizationNumber,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockPersonNumber,
  mockUser,
} from '@/tests/helpers/mock-data';

import { getLegalEntity, getOrganizationEngagements, getPersonEngagements } from './legal-entity.service';

vi.mock('@/services/api.service');

const apiService = new ApiService();
const getSpy = vi.spyOn(apiService, 'get');
const legalEntityBase = `legalentity/2.0/${mockMunicipalityId}`;
const engagements = { engagements: [{ name: mockOrganizationName, relations: [{ description: 'Styrelseledamot' }] }] };

describe('legal-entity.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('getLegalEntity fetches the company by party id', async () => {
    getSpy.mockResolvedValue({ data: { name: mockOrganizationName }, message: 'success' });

    await expect(getLegalEntity(apiService, mockOrganizationPartyId, mockUser)).resolves.toEqual({ name: mockOrganizationName });
    expect(getSpy).toHaveBeenCalledWith({ url: `${legalEntityBase}/${mockOrganizationPartyId}`, sentBy: mockUser });
  });

  describe('getOrganizationEngagements', () => {
    it('looks the engagements up by the organization number of the company', async () => {
      getSpy
        .mockResolvedValueOnce({ data: { organizationNumber: mockOrganizationNumber }, message: 'success' })
        .mockResolvedValueOnce({ data: engagements, message: 'success' });

      await expect(getOrganizationEngagements(apiService, mockOrganizationPartyId, mockUser)).resolves.toEqual(engagements);
      expect(getSpy).toHaveBeenLastCalledWith({
        url: `${legalEntityBase}/engagements/organization/${mockOrganizationNumberDigits}`,
        sentBy: mockUser,
      });
    });

    it('returns no engagements for a company without an organization number', async () => {
      getSpy.mockResolvedValueOnce({ data: { name: mockOrganizationName }, message: 'success' });

      await expect(getOrganizationEngagements(apiService, mockOrganizationPartyId, mockUser)).resolves.toEqual({ engagements: [] });
      expect(getSpy).toHaveBeenCalledTimes(1);
    });
  });

  describe('getPersonEngagements', () => {
    it('asks by personal number but logs a masked url', async () => {
      getSpy.mockResolvedValue({ data: [{ name: mockOrganizationName }], message: 'success' });

      await expect(getPersonEngagements(apiService, mockPersonNumber, mockUser)).resolves.toEqual([{ name: mockOrganizationName }]);
      expect(getSpy).toHaveBeenCalledWith({
        url: `${legalEntityBase}/engagements/person/${mockPersonNumber}`,
        logUrl: `${legalEntityBase}/engagements/person/***`,
        sentBy: mockUser,
      });
    });

    it.each([400, 404])('returns no engagements when LegalEntity answers %i', async status => {
      getSpy.mockRejectedValue(new HttpException(status, 'Not found'));

      await expect(getPersonEngagements(apiService, mockPersonNumber, mockUser)).resolves.toEqual([]);
    });

    it('passes on any other failure', async () => {
      getSpy.mockRejectedValue(new HttpException(500, 'Internal server error from gateway'));

      await expect(getPersonEngagements(apiService, mockPersonNumber, mockUser)).rejects.toMatchObject({ status: 500 });
    });
  });
});
