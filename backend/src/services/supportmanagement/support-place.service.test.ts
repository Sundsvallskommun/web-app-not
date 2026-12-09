import { beforeEach, describe, expect, it, vi } from 'vitest';

import ApiService from '@/services/api.service';
import {
  mockLatitude,
  mockLongitude,
  mockMunicipalityId,
  mockPropertyDesignation,
  mockSupportErrandId,
  mockSupportNamespace,
  mockUser,
} from '@/tests/helpers/mock-data';

import { placeParameters } from './place-parameters';
import { savePlaces, withSavedPlaceParameters } from './support-place.service';

vi.mock('@/services/api.service');

const apiService = new ApiService();
const getSpy = vi.spyOn(apiService, 'get');
const patchSpy = vi.spyOn(apiService, 'patch');

const parametersUrl = `supportmanagement/18.5/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}/parameters`;
const other = { key: 'contactReason', displayName: 'Kontaktorsak', values: ['Fråga'], version: 4 };
const places = [{ propertyDesignation: mockPropertyDesignation }, { lat: mockLatitude, lon: mockLongitude }];
const savedPlaceParameters = placeParameters([{ propertyDesignation: 'GAMMAL 1:1' }]).map(parameter => ({ ...parameter, version: 1 }));

describe('savePlaces', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    patchSpy.mockResolvedValue({ data: {}, message: 'success' });
  });

  it('writes each place key on its own once they all exist, touching no other parameter', async () => {
    getSpy.mockResolvedValue({ data: [other, ...savedPlaceParameters], message: 'success' });

    await expect(savePlaces(apiService, mockSupportErrandId, places, mockUser)).resolves.toEqual(places);

    expect(patchSpy).toHaveBeenCalledTimes(5);
    expect(patchSpy).toHaveBeenCalledWith({ url: `${parametersUrl}/propertyDesignation`, data: [mockPropertyDesignation, ''], sentBy: mockUser });
    expect(patchSpy).toHaveBeenCalledWith({ url: `${parametersUrl}/latitude`, data: ['', String(mockLatitude)], sentBy: mockUser });
    expect(patchSpy).not.toHaveBeenCalledWith(expect.objectContaining({ url: parametersUrl }));
  });

  it('creates missing keys by writing the whole list once, keeping the other parameters without their version', async () => {
    const drakenPlace = { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning', values: ['GAMMAL 1:1'], version: 2 };
    getSpy.mockResolvedValue({ data: [other, drakenPlace], message: 'success' });

    await savePlaces(apiService, mockSupportErrandId, places, mockUser);

    expect(patchSpy).toHaveBeenCalledTimes(1);
    expect(patchSpy).toHaveBeenCalledWith({
      url: parametersUrl,
      data: [{ key: 'contactReason', displayName: 'Kontaktorsak', values: ['Fråga'] }, ...placeParameters(places)],
      sentBy: mockUser,
    });
  });
});

it('withSavedPlaceParameters adds the saved place parameters to an errand update', async () => {
  getSpy.mockResolvedValue({ data: [other, ...savedPlaceParameters], message: 'success' });
  const sent = [{ key: 'contactReason', values: ['Klagomål'] }];

  await expect(withSavedPlaceParameters(apiService, mockSupportErrandId, sent, mockUser)).resolves.toEqual([
    ...sent,
    ...placeParameters([{ propertyDesignation: 'GAMMAL 1:1' }]),
  ]);
});
