import { apiService } from '@services/api-service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getSupportErrandById, getSupportErrandByNumber, updateSupportErrand } from './support-errand-service';

vi.mock('@services/api-service', () => ({ apiService: { get: vi.fn(), patch: vi.fn() } }));

const mockedGet = vi.mocked(apiService.get);
const mockedPatch = vi.mocked(apiService.patch);
const errand = { id: '3f0e57b2-2876-4cb8-aa71-537b5805be27', errandNumber: 'NOT-26115412' };

describe('support errand service', () => {
  beforeEach(() => {
    mockedGet
      .mockReset()
      .mockResolvedValue({ data: { data: errand, message: 'success' } } as Awaited<ReturnType<typeof apiService.get>>);
  });

  it('fetches the errand by its id', async () => {
    await expect(getSupportErrandById(errand.id)).resolves.toEqual(errand);
    expect(mockedGet).toHaveBeenCalledWith(`supportmanagement/errands/${errand.id}`);
  });

  it('fetches the errand by its number', async () => {
    await expect(getSupportErrandByNumber('NOT-26115412')).resolves.toEqual(errand);
    expect(mockedGet).toHaveBeenCalledWith('supportmanagement/errands/errandnumber/NOT-26115412');
  });

  it('sends only the changes, with the version they are based on, and returns the errand as saved', async () => {
    const saved = { ...errand, status: 'SOLVED' };
    mockedPatch.mockResolvedValue({ data: { data: saved, message: 'success' } } as Awaited<
      ReturnType<typeof apiService.patch>
    >);

    await expect(updateSupportErrand(errand.id, 3, { status: 'SOLVED' })).resolves.toEqual(saved);
    expect(mockedPatch).toHaveBeenCalledWith(
      `supportmanagement/errands/${errand.id}`,
      { status: 'SOLVED' },
      { headers: { 'If-Match': '"3"' } }
    );
  });
});
