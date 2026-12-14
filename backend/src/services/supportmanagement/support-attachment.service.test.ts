import { beforeEach, describe, expect, it, vi } from 'vitest';

import { getApiBase } from '@/config/api-config';
import { ErrandAttachmentChannelEnum } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import ApiService from '@/services/api.service';
import {
  mockAttachmentPurposeId,
  mockMunicipalityId,
  mockSupportAttachmentId,
  mockSupportErrandId,
  mockSupportNamespace,
  mockUser,
} from '@/tests/helpers/mock-data';

import { setAttachmentPurpose, uploadSupportAttachment } from './support-attachment.service';

vi.mock('@/services/api.service');
vi.mock('@/utils/logger', () => ({ logger: { error: vi.fn() } }));

const apiService = new ApiService();
const postSpy = vi.spyOn(apiService, 'post');
const patchSpy = vi.spyOn(apiService, 'patch');
const deleteSpy = vi.spyOn(apiService, 'delete');

const attachmentsUrl = `${getApiBase('supportmanagement')}/${mockMunicipalityId}/${mockSupportNamespace}/errands/${mockSupportErrandId}/attachments`;
const attachmentUrl = `${attachmentsUrl}/${mockSupportAttachmentId}`;
const created = { data: '', message: 'success', location: `/api/${attachmentsUrl}/${mockSupportAttachmentId}` };

const file = { buffer: Buffer.from('%PDF-1.7'), mimetype: 'application/pdf', originalname: 'Bilaga åäö.pdf' } as Express.Multer.File;

describe('uploadSupportAttachment', () => {
  beforeEach(() => {
    vi.resetAllMocks();
  });

  it('sends the file as multipart with the chosen channel and returns the id from Location', async () => {
    postSpy.mockResolvedValue(created);

    await expect(
      uploadSupportAttachment(apiService, mockSupportErrandId, file, ErrandAttachmentChannelEnum.EMAIL, undefined, mockUser),
    ).resolves.toBe(mockSupportAttachmentId);

    const [{ url, data, headers }] = postSpy.mock.calls[0] as [{ url: string; data: FormData; headers: Record<string, string> }];
    expect(url).toBe(attachmentsUrl);
    expect(headers).toEqual({ 'Content-Type': 'multipart/form-data' });
    const part = data.get('errandAttachment') as File;
    expect(part.name).toBe('Bilaga åäö.pdf');
    expect(part.type).toBe('application/pdf');
    expect(await part.text()).toBe('%PDF-1.7');
    expect(data.get('channel')).toBe('EMAIL');
    expect(patchSpy).not.toHaveBeenCalled();
  });

  it('sets the purpose on the new attachment when one is given', async () => {
    postSpy.mockResolvedValue(created);
    patchSpy.mockResolvedValue({ data: {}, message: 'success' });

    await uploadSupportAttachment(apiService, mockSupportErrandId, file, ErrandAttachmentChannelEnum.WEB_UI, mockAttachmentPurposeId, mockUser);

    expect(patchSpy).toHaveBeenCalledWith({ url: attachmentUrl, data: { purpose: { id: mockAttachmentPurposeId } }, sentBy: mockUser });
  });

  it('answers 502 when SupportManagement does not say where the attachment went', async () => {
    postSpy.mockResolvedValue({ data: '', message: 'success' });

    await expect(
      uploadSupportAttachment(apiService, mockSupportErrandId, file, ErrandAttachmentChannelEnum.EMAIL, undefined, mockUser),
    ).rejects.toMatchObject({ status: 502 });
  });

  it('removes the attachment again when its purpose cannot be set', async () => {
    postSpy.mockResolvedValue(created);
    patchSpy.mockRejectedValue(new HttpException(400, 'Unknown purpose'));
    deleteSpy.mockResolvedValue({ data: '', message: 'success' });

    await expect(
      uploadSupportAttachment(apiService, mockSupportErrandId, file, ErrandAttachmentChannelEnum.WEB_UI, mockAttachmentPurposeId, mockUser),
    ).rejects.toMatchObject({
      status: 400,
    });
    expect(deleteSpy).toHaveBeenCalledWith({ url: attachmentUrl, sentBy: mockUser });
  });

  it('still reports the purpose failure when the removal fails too', async () => {
    postSpy.mockResolvedValue(created);
    patchSpy.mockRejectedValue(new HttpException(400, 'Unknown purpose'));
    deleteSpy.mockRejectedValue(new HttpException(500, 'Internal server error from gateway'));

    await expect(
      uploadSupportAttachment(apiService, mockSupportErrandId, file, ErrandAttachmentChannelEnum.WEB_UI, mockAttachmentPurposeId, mockUser),
    ).rejects.toMatchObject({
      status: 400,
    });
  });
});

it('setAttachmentPurpose returns the updated attachment', async () => {
  patchSpy.mockResolvedValue({ data: { id: mockSupportAttachmentId, purpose: { id: mockAttachmentPurposeId } }, message: 'success' });

  await expect(setAttachmentPurpose(apiService, mockSupportErrandId, mockSupportAttachmentId, mockAttachmentPurposeId, mockUser)).resolves.toEqual({
    id: mockSupportAttachmentId,
    purpose: { id: mockAttachmentPurposeId },
  });
});
