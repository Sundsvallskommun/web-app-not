import { apiService } from '@services/api-service';
import { expect, it, vi } from 'vitest';

import { getSupportPlaces } from './support-place-service';

vi.mock('@services/api-service', () => ({ apiService: { get: vi.fn() } }));

it('fetches the places of the errand', async () => {
  const places = [{ propertyDesignation: 'FASTIGHET 1' }];
  const mockedGet = vi.mocked(apiService.get);
  mockedGet.mockResolvedValue({ data: { data: places, message: 'success' } } as Awaited<
    ReturnType<typeof apiService.get>
  >);

  await expect(getSupportPlaces('errand-id')).resolves.toEqual(places);
  expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands/errand-id/places');
});
