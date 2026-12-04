import { apiService } from '@services/api-service';
import { beforeEach, expect, it, vi } from 'vitest';

import { getSupportErrands } from './errand-list-service';

vi.mock('@services/api-service', () => ({ apiService: { get: vi.fn() } }));

const mockedGet = vi.mocked(apiService.get);
const page = { content: [], totalElements: 0 };

beforeEach(() => {
  mockedGet
    .mockReset()
    .mockResolvedValue({ data: { data: page, message: 'success' } } as Awaited<ReturnType<typeof apiService.get>>);
});

it('sends statuses comma-separated and returns the page', async () => {
  await expect(
    getSupportErrands({ status: ['NEW', 'ONGOING'], page: 1, size: 30, sort: 'touched,desc' })
  ).resolves.toEqual(page);
  expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands', {
    params: { status: 'NEW,ONGOING', page: 1, size: 30, sort: 'touched,desc' },
  });
});

it('sends no status when asked for every status', async () => {
  await getSupportErrands({ page: 0, size: 12, sort: 'touched,desc' });
  expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands', {
    params: { status: undefined, page: 0, size: 12, sort: 'touched,desc' },
  });
});
