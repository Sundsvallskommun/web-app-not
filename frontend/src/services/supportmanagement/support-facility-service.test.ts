import { apiService } from '@services/api-service';
import { expect, it, vi } from 'vitest';

import { getSupportFacilities } from './support-facility-service';

vi.mock('@services/api-service', () => ({ apiService: { get: vi.fn() } }));

it('fetches the facilities of the errand', async () => {
  const facilities = [{ propertyDesignation: 'FASTIGHET 1' }];
  const mockedGet = vi.mocked(apiService.get);
  mockedGet.mockResolvedValue({ data: { data: facilities, message: 'success' } } as Awaited<
    ReturnType<typeof apiService.get>
  >);

  await expect(getSupportFacilities('errand-id')).resolves.toEqual(facilities);
  expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands/errand-id/facilities');
});
