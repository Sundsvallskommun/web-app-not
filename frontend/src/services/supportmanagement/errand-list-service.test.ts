import { apiService } from '@services/api-service';
import { mockAdUsername, mockTertiaryAdUsername } from '@utils/test/mock-data';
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

const noFilters = { status: [], type: [], priority: [], channel: [], assignee: [], from: '', to: '' };
const paging = { page: 1, size: 30, sort: 'touched,desc' };

it('sends the filters as the backend wants them and returns the page', async () => {
  const filters = {
    status: ['NEW', 'ONGOING'],
    type: ['ROOT/A'],
    priority: ['HIGH', 'LOW'],
    channel: ['PHONE'],
    assignee: [mockAdUsername, mockTertiaryAdUsername],
    from: '2026-11-01',
    to: '2026-11-30',
  };
  await expect(getSupportErrands({ filters, query: 'text', ...paging })).resolves.toEqual(page);
  expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands', {
    params: {
      ...paging,
      query: 'text',
      status: 'NEW,ONGOING',
      labelCategory: 'ROOT/A',
      priority: 'HIGH,LOW',
      channel: 'PHONE',
      assignedTo: `${mockAdUsername},${mockTertiaryAdUsername}`,
      createdFrom: expect.stringMatching(/^2026-10-31T23:59:59\.999[+-]/) as string,
      createdTo: expect.stringMatching(/^2026-12-01T00:00:00\.000[+-]/) as string,
    },
  });
});

it('sends no limits without filters', async () => {
  await getSupportErrands({ filters: noFilters, ...paging });
  const [, options] = mockedGet.mock.lastCall ?? [];
  expect(JSON.parse(JSON.stringify(options?.params))).toEqual(paging);
});
