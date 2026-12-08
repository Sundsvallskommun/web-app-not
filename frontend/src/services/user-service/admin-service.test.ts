import { apiService } from '@services/api-service';
import { mockAdDisplayName, mockAdUsername } from '@utils/test/mock-data';
import { expect, it, vi } from 'vitest';

import { getAdmins } from './admin-service';

vi.mock('@services/api-service', () => ({ apiService: { get: vi.fn() } }));

it('returns the admins', async () => {
  const admins = [{ name: mockAdUsername, displayName: mockAdDisplayName }];
  const mockedGet = vi.mocked(apiService.get);
  mockedGet.mockResolvedValue({ data: { data: admins, message: 'success' } } as Awaited<
    ReturnType<typeof apiService.get>
  >);

  await expect(getAdmins()).resolves.toEqual(admins);
  expect(mockedGet).toHaveBeenCalledWith('users/admins');
});
