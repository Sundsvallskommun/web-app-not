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
  mockPersonNumberShort,
  mockUser,
} from '@/tests/helpers/mock-data';

import {
  getLegalEntity,
  getOrganizationEngagements,
  getOrganizationNumber,
  getPartyIdByOrganizationNumber,
  getPersonEngagements,
} from './legal-entity.service';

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

  describe('getPartyIdByOrganizationNumber', () => {
    it.each([
      ['an organization number with dash', mockOrganizationNumber, mockOrganizationNumberDigits],
      ["a sole trader's personal number with century", mockPersonNumber, mockPersonNumberShort],
    ])('asks LegalEntity with ten digits for %s, masking the url in logs', async (_kind, number, digits) => {
      getSpy.mockResolvedValue({ data: mockOrganizationPartyId, message: 'success' });

      await expect(getPartyIdByOrganizationNumber(apiService, number, mockUser)).resolves.toBe(mockOrganizationPartyId);
      expect(getSpy).toHaveBeenCalledWith({
        url: `${legalEntityBase}/${digits}/guid`,
        logUrl: `${legalEntityBase}/***/guid`,
        sentBy: mockUser,
      });
    });

    it('returns undefined when LegalEntity knows of no such company', async () => {
      getSpy.mockRejectedValue(new HttpException(404, 'Not found'));

      await expect(getPartyIdByOrganizationNumber(apiService, mockOrganizationNumber, mockUser)).resolves.toBeUndefined();
    });

    it('passes other upstream errors on', async () => {
      getSpy.mockRejectedValue(new HttpException(500, 'Down'));

      await expect(getPartyIdByOrganizationNumber(apiService, mockOrganizationNumber, mockUser)).rejects.toThrow('Down');
    });
  });

  describe('getOrganizationNumber', () => {
    it('fetches the organization number by party id', async () => {
      getSpy.mockResolvedValue({ data: mockOrganizationNumberDigits, message: 'success' });

      await expect(getOrganizationNumber(apiService, mockOrganizationPartyId, mockUser)).resolves.toBe(mockOrganizationNumberDigits);
      expect(getSpy).toHaveBeenCalledWith({
        url: `${legalEntityBase}/${mockOrganizationPartyId}/organizationnumber`,
        responseType: 'text',
        sentBy: mockUser,
      });
    });

    it.each([
      ['a JSON number', Number(mockOrganizationNumberDigits)],
      ['a string that is not ten digits', mockOrganizationNumber],
    ])('answers 502, without the number, when LegalEntity sends %s', async (_kind, data) => {
      getSpy.mockResolvedValue({ data, message: 'success' });

      const lookup = getOrganizationNumber(apiService, mockOrganizationPartyId, mockUser);

      await expect(lookup).rejects.toMatchObject({ status: 502 });
      await expect(lookup).rejects.not.toThrow(new RegExp(`${mockOrganizationNumberDigits}|${mockOrganizationNumber}`));
    });

    it('returns undefined when LegalEntity knows of no such party', async () => {
      getSpy.mockRejectedValue(new HttpException(404, 'Not found'));

      await expect(getOrganizationNumber(apiService, mockOrganizationPartyId, mockUser)).resolves.toBeUndefined();
    });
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
