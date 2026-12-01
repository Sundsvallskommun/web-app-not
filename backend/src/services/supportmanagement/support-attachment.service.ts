import { supportErrandsPath } from '@/config/supportmanagement';
import { ErrandAttachment, ErrandAttachmentChannelEnum, UpdateErrandAttachmentRequest } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { logger } from '@/utils/logger';

const attachmentPath = (errandId: string, attachmentId: string): string => supportErrandsPath(errandId, 'attachments', attachmentId);

export const setAttachmentPurpose = async (
  apiService: ApiService,
  errandId: string,
  attachmentId: string,
  purposeId: string,
  user: User,
): Promise<ErrandAttachment> => {
  const data: UpdateErrandAttachmentRequest = { purpose: { id: purposeId } };
  const res = await apiService.patch<ErrandAttachment>({ url: attachmentPath(errandId, attachmentId), data, sentBy: user });
  return res.data;
};

/** SupportManagement answers 201 with the new attachment's url in Location, e.g. `.../attachments/{id}`. */
const attachmentIdFromLocation = (location: string | undefined): string | undefined => {
  if (!location) {
    return undefined;
  }
  const lastSegment = new URL(location, 'http://unused').pathname.split('/').filter(Boolean).pop();
  return lastSegment ? decodeURIComponent(lastSegment) : undefined;
};

/**
 * Saves the file on the errand and, when given, sets its purpose; returns the new attachment's id. Setting the purpose
 * is a second call, so if it fails the attachment is removed again: the handler sees one failed upload to retry, not a
 * saved file without its purpose next to an error.
 */
export const uploadSupportAttachment = async (
  apiService: ApiService,
  errandId: string,
  file: Express.Multer.File,
  purposeId: string | undefined,
  user: User,
): Promise<string> => {
  const form = new FormData();
  form.append('errandAttachment', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
  form.append('channel', ErrandAttachmentChannelEnum.WEB_UI);

  // An explicit multipart type: with ApiService's default application/json, axios would turn the form into JSON.
  // Axios adds the boundary itself.
  const res = await apiService.post<unknown>({
    url: supportErrandsPath(errandId, 'attachments'),
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
    sentBy: user,
  });

  const attachmentId = attachmentIdFromLocation(res.location);
  if (!attachmentId) {
    throw new HttpException(502, 'SupportManagement did not say where the attachment was saved');
  }

  if (purposeId) {
    await setAttachmentPurpose(apiService, errandId, attachmentId, purposeId, user).catch(async (error: unknown) => {
      await apiService.delete<unknown>({ url: attachmentPath(errandId, attachmentId), sentBy: user }).catch(() => {
        logger.error(`Could not remove attachment ${attachmentId} on errand ${errandId} after its purpose could not be set`);
      });
      throw error;
    });
  }

  return attachmentId;
};
