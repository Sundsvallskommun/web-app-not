import { ATTACHMENT_STALL_TIMEOUT_MS, namespaceErrandsPath, supportErrandsPath } from '@/config/supportmanagement';
import { ErrandAttachment } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { logger } from '@/utils/logger';

/** Where the files are copied to: an errand in another namespace. */
export interface AttachmentCopyTarget {
  namespace: string;
  errandId: string;
}

/** An attachment of NOT's errand, as SupportManagement lists it. */
export type StoredAttachment = ErrandAttachment & { id: string };

/** The same file: an earlier try of the copy saved it already. */
const isSameFile = (first: ErrandAttachment, second: ErrandAttachment): boolean =>
  !!first.hash && first.hash === second.hash && first.fileName === second.fileName;

/** The file of one of NOT's attachments, ready to upload elsewhere. */
export const downloadAttachment = async (apiService: ApiService, errandId: string, attachment: StoredAttachment, user: User): Promise<Blob> => {
  const file = await apiService.get<ArrayBuffer>({
    url: supportErrandsPath(errandId, 'attachments', attachment.id),
    responseType: 'arraybuffer',
    timeout: ATTACHMENT_STALL_TIMEOUT_MS,
    sentBy: user,
  });
  return new Blob([new Uint8Array(file.data)], { type: attachment.mimeType ?? 'application/octet-stream' });
};

const copyAttachment = async (apiService: ApiService, errandId: string, attachment: StoredAttachment, target: AttachmentCopyTarget, user: User) => {
  const form = new FormData();
  form.append('errandAttachment', await downloadAttachment(apiService, errandId, attachment, user), attachment.fileName ?? attachment.id);
  // Its purpose is left behind: purposes are registered per namespace.
  if (attachment.channel) form.append('channel', attachment.channel);
  // An explicit multipart type: with ApiService's default application/json, axios would turn the form into JSON.
  await apiService.post<unknown>({
    url: namespaceErrandsPath(target.namespace, target.errandId, 'attachments'),
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
    sentBy: user,
  });
};

/**
 * Copies the chosen attachments of NOT's errand to the errand in the other namespace, one at a time, skipping those it
 * holds already. The errand exists by then, so a file that fails is logged and its id returned, not thrown; when the
 * target's files cannot be listed, every id is returned.
 */
export const copyAttachments = async (
  apiService: ApiService,
  errandId: string,
  attachments: StoredAttachment[],
  target: AttachmentCopyTarget,
  user: User,
): Promise<string[]> => {
  if (attachments.length === 0) return [];
  let copied: ErrandAttachment[];
  try {
    ({ data: copied } = await apiService.get<ErrandAttachment[]>({
      url: namespaceErrandsPath(target.namespace, target.errandId, 'attachments'),
      sentBy: user,
    }));
  } catch (error) {
    // Without the list a retry could copy a file twice, so none is copied.
    logger.error(`The attachments of ${target.namespace}/${target.errandId} could not be listed, so none were copied`, error);
    return attachments.map(attachment => attachment.id);
  }

  const failed: string[] = [];
  for (const attachment of attachments) {
    if (copied.some(existing => isSameFile(existing, attachment))) continue;
    try {
      await copyAttachment(apiService, errandId, attachment, target, user);
    } catch (error) {
      logger.error(`Attachment ${attachment.id} could not be copied to ${target.namespace}/${target.errandId}`, error);
      failed.push(attachment.id);
    }
  }
  return failed;
};
