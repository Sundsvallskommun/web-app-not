import { apiService } from '@services/api-service';
import { mockAdUsername } from '@utils/test/mock-data';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getSupportErrandCount } from './errand-count-service';

vi.mock('@services/api-service', () => ({ apiService: { get: vi.fn() } }));

const mockedGet = vi.mocked(apiService.get);

describe('getSupportErrandCount', () => {
  beforeEach(() => {
    mockedGet
      .mockReset()
      .mockResolvedValue({ data: { data: { count: 7 }, message: 'success' } } as Awaited<
        ReturnType<typeof apiService.get>
      >);
  });

  it('leaves out the status when none is given', async () => {
    await getSupportErrandCount({ assignedTo: [mockAdUsername] });
    expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands/count', {
      params: { status: undefined, assignedTo: mockAdUsername },
    });
  });

  it('sends statuses comma-separated and returns the count', async () => {
    await expect(
      getSupportErrandCount({ status: ['NEW', 'ONGOING'], assignedTo: [mockAdUsername, 'bob02'] })
    ).resolves.toBe(7);
    expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands/count', {
      params: { status: 'NEW,ONGOING', assignedTo: `${mockAdUsername},bob02` },
    });
  });
});
