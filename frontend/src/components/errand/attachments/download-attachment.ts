import { getSupportAttachmentFile } from '@services/supportmanagement/support-attachment-service';

/** How long the file's blob URL is kept: released at once, some browsers cancel the download. */
const REVOKE_DELAY_MS = 1000;

/**
 * Hands the file to the browser as a download under the name. The backend serves files as downloads in a type that
 * cannot run as a page, so the blob URL cannot either.
 */
export const saveFile = (file: Blob, fileName: string): void => {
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

/** Fetches the attachment's file and saves it under its own name. */
export const downloadAttachment = async (errandId: string, attachmentId: string, fileName: string): Promise<void> => {
  saveFile(await getSupportAttachmentFile(errandId, attachmentId), fileName);
};
