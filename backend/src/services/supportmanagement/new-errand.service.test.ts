import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getApiBase } from '@/config/api-config';
import ApiService from '@/services/api.service';
import { mockMunicipalityId, mockSupportErrandId, mockSupportNamespace, mockUser } from '@/tests/helpers/mock-data';

import { createSupportErrand } from './new-errand.service';

vi.mock('@/services/api.service');

const apiService = new ApiService();
const getSpy = vi.spyOn(apiService, 'get');
const postSpy = vi.spyOn(apiService, 'post');

const errandsUrl = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands`;
const labelId = 'aaaaaaaa-bbbb-4ccc-8ddd-000000000001';

describe('createSupportErrand', () => {
  beforeEach(() => {
    vi.resetAllMocks();
    postSpy.mockResolvedValue({ data: '', message: 'success', location: `/${errandsUrl}/${mockSupportErrandId}` });
    getSpy.mockResolvedValue({ data: { id: mockSupportErrandId, errandNumber: 'NOT-26120002' }, message: 'success' });
  });

  it('creates an errand with the defaults, assigned to the user, and returns it as stored', async () => {
    await expect(createSupportErrand(apiService, {}, mockUser)).resolves.toEqual({ id: mockSupportErrandId, errandNumber: 'NOT-26120002' });
    expect(postSpy).toHaveBeenCalledWith({
      url: errandsUrl,
      data: {
        title: 'Nytt ärende',
        priority: 'MEDIUM',
        status: 'NEW',
        channel: 'PHONE',
        reporterUserId: mockUser.username,
        assignedUserId: mockUser.username,
        labels: [],
      },
      sentBy: mockUser,
    });
    expect(getSpy).toHaveBeenCalledWith({ url: `${errandsUrl}/${mockSupportErrandId}`, sentBy: mockUser });
  });

  it('creates the errand with the labels and description it is registered with', async () => {
    await createSupportErrand(apiService, { labels: [{ id: labelId, version: 2 }], description: '<p>Ringde om bygglov</p>' }, mockUser);
    expect(postSpy).toHaveBeenCalledWith(
      expect.objectContaining({
        data: expect.objectContaining({ labels: [{ id: labelId, version: 2 }], description: '<p>Ringde om bygglov</p>' }) as unknown,
      }),
    );
  });

  it('creates the errand with the channel it is registered with', async () => {
    await createSupportErrand(apiService, { channel: 'EMAIL' }, mockUser);
    expect(postSpy).toHaveBeenCalledWith(expect.objectContaining({ data: expect.objectContaining({ channel: 'EMAIL' }) as unknown }));
  });

  it('refuses an answer that does not say where the new errand is', async () => {
    postSpy.mockResolvedValue({ data: '', message: 'success' });
    await expect(createSupportErrand(apiService, {}, mockUser)).rejects.toMatchObject({ status: 502 });
  });
});
