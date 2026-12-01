import { beforeEach, describe, expect, it, vi } from 'vitest';

import { HttpException } from '@/exceptions/HttpException';
import ApiService from '@/services/api.service';
import {
  mockInvalidOrganizationNumber,
  mockMunicipalityId,
  mockOrganizationNumber,
  mockOrganizationNumberDigits,
  mockOrganizationPartyId,
  mockUser,
} from '@/tests/helpers/mock-data';

import { getPartyIdByOrganizationNumber } from './party.service';

vi.mock('@/services/api.service');

const apiService = new ApiService();
const getSpy = vi.spyOn(apiService, 'get');
const partyBase = `party/2.2/${mockMunicipalityId}`;

describe('getPartyIdByOrganizationNumber', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('asks Party for the enterprise by organization number without its dash', async () => {
    getSpy.mockResolvedValue({ data: mockOrganizationPartyId, message: 'success' });

    await expect(getPartyIdByOrganizationNumber(apiService, mockOrganizationNumber, mockUser)).resolves.toBe(mockOrganizationPartyId);
    expect(getSpy).toHaveBeenCalledWith({ url: `${partyBase}/ENTERPRISE/${mockOrganizationNumberDigits}/partyId`, sentBy: mockUser });
  });

  it('returns undefined when Party knows of no such enterprise', async () => {
    getSpy.mockRejectedValue(new HttpException(404, 'Not found'));

    await expect(getPartyIdByOrganizationNumber(apiService, mockOrganizationNumber, mockUser)).resolves.toBeUndefined();
  });

  it('passes on any other failure', async () => {
    getSpy.mockRejectedValue(new HttpException(500, 'Internal server error from gateway'));

    await expect(getPartyIdByOrganizationNumber(apiService, mockOrganizationNumber, mockUser)).rejects.toMatchObject({ status: 500 });
  });

  it('does not call Party for an invalid organization number', async () => {
    await expect(getPartyIdByOrganizationNumber(apiService, mockInvalidOrganizationNumber, mockUser)).resolves.toBeUndefined();
    expect(getSpy).not.toHaveBeenCalled();
  });
});
