import { getSupportAttachmentFile } from '@services/supportmanagement/support-attachment-service';

/** How long the file's blob URL is kept: released at once, some browsers cancel the download. */
const REVOKE_DELAY_MS = 1000;

/**
 * Fetches the attachment's file and hands it to the browser as a download under its own name. The backend serves it
 * as a download in a type that cannot run as a page, so the blob URL cannot either.
 */
export const downloadAttachment = async (errandId: string, attachmentId: string, fileName: string): Promise<void> => {
  const file = await getSupportAttachmentFile(errandId, attachmentId);
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = fileName;
  // Firefox only follows a link that is in the document.
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => {
    URL.revokeObjectURL(url);
  }, REVOKE_DELAY_MS);
};
