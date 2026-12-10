import {
  NewSupportAttachmentInput,
  SupportAttachmentApiResponse,
  SupportAttachmentCreatedApiResponse,
  SupportAttachmentListApiResponse,
  SupportAttachmentPurposeInput,
  SupportErrandAttachment,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

const attachmentsPath = (errandId: string, attachmentId?: string): string =>
  `supportmanagement/errands/${encodeURIComponent(errandId)}/attachments${
    attachmentId ? `/${encodeURIComponent(attachmentId)}` : ''
  }`;

/** Fetches the errand's attachments: their names, sizes and purposes, not the files. */
export const getSupportAttachments = (errandId: string): Promise<SupportErrandAttachment[]> =>
  apiService.get<SupportAttachmentListApiResponse>(attachmentsPath(errandId)).then((res) => res.data.data);

/**
 * Uploads one file to the errand with the channel it came through and, when given, its purpose; resolves to the new
 * attachment's id.
 */
export const uploadSupportAttachment = (
  errandId: string,
  file: File,
  { channel, purposeId }: NewSupportAttachmentInput
): Promise<string> => {
  const form = new FormData();
  form.append('file', file, file.name);
  form.append('channel', channel);
  if (purposeId) form.append('purposeId', purposeId);
  // Not apiService's default application/json, which would make axios send the form as JSON. In the browser axios then
  // leaves the type to the browser, which adds the boundary.
  return apiService
    .post<SupportAttachmentCreatedApiResponse>(attachmentsPath(errandId), form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then((res) => res.data.data.id);
};

/** Sets what the attachment is for. SupportManagement cannot take a purpose away, only change it. */
export const updateSupportAttachmentPurpose = (
  errandId: string,
  attachmentId: string,
  purposeId: string
): Promise<SupportErrandAttachment> => {
  const body: SupportAttachmentPurposeInput = { purposeId };
  return apiService
    .patch<SupportAttachmentApiResponse>(attachmentsPath(errandId, attachmentId), body)
    .then((res) => res.data.data);
};

/** Removes the attachment; refused with 409 while something else on the errand keeps it. */
export const deleteSupportAttachment = (errandId: string, attachmentId: string): Promise<void> =>
  apiService.delete(attachmentsPath(errandId, attachmentId)).then(() => undefined);

/** Fetches the file itself. */
export const getSupportAttachmentFile = (errandId: string, attachmentId: string): Promise<Blob> =>
  apiService.get<Blob>(attachmentsPath(errandId, attachmentId), { responseType: 'blob' }).then((res) => res.data);
