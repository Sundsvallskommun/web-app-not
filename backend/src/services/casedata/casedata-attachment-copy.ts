import { casedataErrandsPath } from '@/config/casedata';
import { Attachment, AttachmentChannelEnum } from '@/data-contracts/case-data/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { downloadAttachment, StoredAttachment } from '@/services/supportmanagement/attachment-copy';
import { logger } from '@/utils/logger';

/** Where the files are copied to: an errand in a Casedata namespace. */
export interface CasedataAttachmentTarget {
  namespace: string;
  errandId: number;
}

/** The category every copied file gets, as in Draken's forward: Casedata's categories are per namespace. */
const COPIED_ATTACHMENT_CATEGORY = 'OTHER';

/** The same file: an earlier try of the copy saved it already. Both systems hash a file's content with SHA-256. */
const isSameFile = (copied: Attachment, attachment: StoredAttachment): boolean =>
  !!copied.hash && copied.hash === attachment.hash && copied.name === attachment.fileName;

const extensionOf = (fileName: string): string | undefined => (fileName.includes('.') ? fileName.split('.').pop() : undefined);

const copyAttachment = async (
  apiService: ApiService,
  errandId: string,
  attachment: StoredAttachment,
  { namespace, errandId: casedataErrandId }: CasedataAttachmentTarget,
  user: User,
) => {
  const name = attachment.fileName ?? attachment.id;
  const extension = extensionOf(name);
  const metadata: Attachment = {
    category: COPIED_ATTACHMENT_CATEGORY,
    name,
    ...(extension && { extension }),
    ...(attachment.mimeType && { mimeType: attachment.mimeType }),
    channel: AttachmentChannelEnum.WEB_UI,
  };
  const form = new FormData();
  // Casedata reads the metadata from a JSON part named attachment and the content from a part named file.
  form.append('attachment', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
  form.append('file', await downloadAttachment(apiService, errandId, attachment, user), name);
  // An explicit multipart type: with ApiService's default application/json, axios would turn the form into JSON.
  await apiService.post<unknown>({
    url: casedataErrandsPath(namespace, String(casedataErrandId), 'attachments'),
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
    sentBy: user,
  });
};

/**
 * Copies the chosen attachments of NOT's errand to the Casedata errand, one at a time, skipping those it holds already.
 * The errand exists by then, so a file that fails is logged and its id returned, not thrown; when the Casedata errand's
 * files cannot be listed, every id is returned.
 */
export const copyAttachmentsToCasedata = async (
  apiService: ApiService,
  errandId: string,
  attachments: StoredAttachment[],
  target: CasedataAttachmentTarget,
  user: User,
): Promise<string[]> => {
  if (attachments.length === 0) return [];
  const attachmentsUrl = casedataErrandsPath(target.namespace, String(target.errandId), 'attachments');
  let copied: Attachment[];
  try {
    ({ data: copied } = await apiService.get<Attachment[]>({ url: attachmentsUrl, sentBy: user }));
  } catch (error) {
    // Without the list a retry could copy a file twice, so none is copied.
    logger.error(`The attachments of ${target.namespace}/${String(target.errandId)} could not be listed, so none were copied`, error);
    return attachments.map(attachment => attachment.id);
  }

  const failed: string[] = [];
  for (const attachment of attachments) {
    if (copied.some(existing => isSameFile(existing, attachment))) continue;
    try {
      await copyAttachment(apiService, errandId, attachment, target, user);
    } catch (error) {
      logger.error(`Attachment ${attachment.id} could not be copied to ${target.namespace}/${String(target.errandId)}`, error);
      failed.push(attachment.id);
    }
  }
  return failed;
};
