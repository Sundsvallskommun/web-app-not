import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getApiBase } from '@/config/api-config';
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

const errandUrl = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}`;
const other = { key: 'contactReason', displayName: 'Kontaktorsak', values: ['Fråga'], version: 4 };
const places = [{ propertyDesignation: mockPropertyDesignation }, { lat: mockLatitude, lon: mockLongitude }];
const savedPlaceParameters = placeParameters([{ propertyDesignation: 'GAMMAL 1:1' }]).map(parameter => ({ ...parameter, version: 1 }));

describe('savePlaces', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    patchSpy.mockResolvedValue({ data: {}, message: 'success' });
  });

  it('updates the errand against the version read, with the other parameters as they are and the new places', async () => {
    getSpy.mockResolvedValue({ data: { id: mockSupportErrandId, parameters: [other, ...savedPlaceParameters] }, message: 'success' });

    await savePlaces(apiService, mockSupportErrandId, places, '"7"', mockUser);

    expect(getSpy).toHaveBeenCalledWith({ url: errandUrl, sentBy: mockUser });
    expect(patchSpy).toHaveBeenCalledOnce();
    expect(patchSpy).toHaveBeenCalledWith({
      url: errandUrl,
      data: { parameters: [{ key: 'contactReason', displayName: 'Kontaktorsak', values: ['Fråga'] }, ...placeParameters(places)] },
      headers: { 'If-Match': '"7"' },
      sentBy: mockUser,
    });
  });

  it("replaces Draken's places, which have no group and no coordinates", async () => {
    const drakenPlace = { key: 'propertyDesignation', displayName: 'Fastighetsbeteckning', values: ['GAMMAL 1:1'], version: 2 };
    getSpy.mockResolvedValue({ data: { id: mockSupportErrandId, parameters: [drakenPlace] }, message: 'success' });

    await savePlaces(apiService, mockSupportErrandId, [], '"7"', mockUser);

    expect(patchSpy).toHaveBeenCalledWith(expect.objectContaining({ data: { parameters: placeParameters([]) } }));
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
