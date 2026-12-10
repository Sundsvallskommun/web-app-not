import { NewSupportAttachmentInputChannelEnum } from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import {
  deleteSupportAttachment,
  getSupportAttachmentFile,
  getSupportAttachments,
  updateSupportAttachmentPurpose,
  uploadSupportAttachment,
} from './support-attachment-service';

vi.mock('@services/api-service', () => ({
  apiService: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() },
}));

type Resolved<T extends (...args: never[]) => unknown> = Awaited<ReturnType<T>>;

const PATH = 'supportmanagement/errands/errand-id/attachments';

beforeEach(() => {
  vi.resetAllMocks();
});

describe('support attachment service', () => {
  it('fetches the attachments of the errand', async () => {
    const attachments = [{ id: 'attachment-id', fileName: 'ritning.pdf' }];
    vi.mocked(apiService.get).mockResolvedValue({ data: { data: attachments, message: 'success' } } as Resolved<
      typeof apiService.get
    >);

    await expect(getSupportAttachments('errand-id')).resolves.toEqual(attachments);
    expect(apiService.get).toHaveBeenCalledWith(PATH);
  });

  it('uploads a file as multipart, with its channel and purpose', async () => {
    vi.mocked(apiService.post).mockResolvedValue({ data: { data: { id: 'new-id' }, message: 'success' } } as Resolved<
      typeof apiService.post
    >);
    const file = new File(['innehåll'], 'ritning.pdf', { type: 'application/pdf' });

    await expect(
      uploadSupportAttachment('errand-id', file, {
        channel: NewSupportAttachmentInputChannelEnum.EMAIL,
        purposeId: 'purpose-id',
      })
    ).resolves.toBe('new-id');

    const [url, form, options] = vi.mocked(apiService.post).mock.calls[0] ?? [];
    expect(url).toBe(PATH);
    expect(options).toEqual({ headers: { 'Content-Type': 'multipart/form-data' } });
    expect(form).toBeInstanceOf(FormData);
    const sent = form as FormData;
    expect((sent.get('file') as File).name).toBe('ritning.pdf');
    expect(sent.get('channel')).toBe('EMAIL');
    expect(sent.get('purposeId')).toBe('purpose-id');
  });

  it('leaves the purpose out when there is none', async () => {
    vi.mocked(apiService.post).mockResolvedValue({ data: { data: { id: 'new-id' }, message: 'success' } } as Resolved<
      typeof apiService.post
    >);

    await uploadSupportAttachment('errand-id', new File(['x'], 'a.txt', { type: 'text/plain' }), {
      channel: NewSupportAttachmentInputChannelEnum.WEB_UI,
    });

    const form = vi.mocked(apiService.post).mock.calls[0]?.[1] as FormData;
    expect(form.has('purposeId')).toBe(false);
  });

  it('changes the purpose of an attachment', async () => {
    const attachment = { id: 'attachment-id', purpose: { id: 'purpose-id' } };
    vi.mocked(apiService.patch).mockResolvedValue({ data: { data: attachment, message: 'success' } } as Resolved<
      typeof apiService.patch
    >);

    await expect(updateSupportAttachmentPurpose('errand-id', 'attachment-id', 'purpose-id')).resolves.toEqual(
      attachment
    );
    expect(apiService.patch).toHaveBeenCalledWith(`${PATH}/attachment-id`, { purposeId: 'purpose-id' });
  });

  it('deletes an attachment', async () => {
    vi.mocked(apiService.delete).mockResolvedValue({ data: undefined } as Resolved<typeof apiService.delete>);

    await deleteSupportAttachment('errand-id', 'attachment-id');
    expect(apiService.delete).toHaveBeenCalledWith(`${PATH}/attachment-id`);
  });

  it('fetches the file as a blob', async () => {
    const blob = new Blob(['innehåll']);
    vi.mocked(apiService.get).mockResolvedValue({ data: blob } as Resolved<typeof apiService.get>);

    await expect(getSupportAttachmentFile('errand-id', 'attachment-id')).resolves.toBe(blob);
    expect(apiService.get).toHaveBeenCalledWith(`${PATH}/attachment-id`, { responseType: 'blob' });
  });
});
