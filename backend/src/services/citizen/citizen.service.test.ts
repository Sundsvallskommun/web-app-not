import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiService from '@/services/api.service';
import { mockCitizenPartyId, mockFirstName, mockMunicipalityId, mockPersonNumber, mockUser } from '@/tests/helpers/mock-data';

import { getCitizen, getPartyIdByPersonNumber, getPersonNumber } from './citizen.service';

vi.mock('@/services/api.service');

const apiService = new ApiService();
const getSpy = vi.spyOn(apiService, 'get');
const postSpy = vi.spyOn(apiService, 'post');
const citizenBase = `citizen/3.0/${mockMunicipalityId}`;

describe('citizen.service', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  describe('getPartyIdByPersonNumber', () => {
    it('sends the personal number in the body and returns the party id', async () => {
      postSpy.mockResolvedValue({
        data: [{ personNumber: mockPersonNumber, personId: mockCitizenPartyId, success: true }],
        message: 'success',
      });

      await expect(getPartyIdByPersonNumber(apiService, mockPersonNumber, mockUser)).resolves.toBe(mockCitizenPartyId);
      expect(postSpy).toHaveBeenCalledWith({ url: `${citizenBase}/guid/batch`, data: [mockPersonNumber], sentBy: mockUser });
    });

    it('returns undefined when the lookup did not succeed', async () => {
      postSpy.mockResolvedValue({
        data: [{ personNumber: mockPersonNumber, success: false, errorMessage: 'Not found' }],
        message: 'success',
      });

      await expect(getPartyIdByPersonNumber(apiService, mockPersonNumber, mockUser)).resolves.toBeUndefined();
    });
  });

  it('getCitizen fetches the person by party id', async () => {
    getSpy.mockResolvedValue({ data: { personId: mockCitizenPartyId, givenname: mockFirstName }, message: 'success' });

    await expect(getCitizen(apiService, mockCitizenPartyId, mockUser)).resolves.toEqual({ personId: mockCitizenPartyId, givenname: mockFirstName });
    expect(getSpy).toHaveBeenCalledWith({ url: `${citizenBase}/${mockCitizenPartyId}`, sentBy: mockUser });
  });

  describe('getPersonNumber', () => {
    it.each([
      ['a string', mockPersonNumber],
      ['a number', Number(mockPersonNumber)],
    ])('returns the personal number as a string when Citizen sends %s', async (_kind, data) => {
      getSpy.mockResolvedValue({ data, message: 'success' });

      await expect(getPersonNumber(apiService, mockCitizenPartyId, mockUser)).resolves.toBe(mockPersonNumber);
      expect(getSpy).toHaveBeenCalledWith({ url: `${citizenBase}/${mockCitizenPartyId}/personnumber`, sentBy: mockUser });
    });

    it('returns undefined for an empty answer', async () => {
      getSpy.mockResolvedValue({ data: '', message: 'success' });

      await expect(getPersonNumber(apiService, mockCitizenPartyId, mockUser)).resolves.toBeUndefined();
    });
  });
});
