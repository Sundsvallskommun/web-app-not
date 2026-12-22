import {
  removeSupportMeasureAttachment,
  uploadSupportMeasureAttachment,
} from '@services/supportmanagement/support-measure-service';
import { TFunction } from 'i18next';

import { FileChanges } from '../attachments/use-pending-files';
import { isConflict } from '../save/use-save-errand';

interface FileChangeResult {
  /** The errand's version after the last write that went through. */
  version: number;
  failedUploads: string[];
  removalFailed: boolean;
}

export const hasFileChanges = (files: FileChanges): boolean => files.added.length > 0 || files.removedIds.length > 0;

/**
 * Adds and removes the measure's files one at a time, each against the version the last one left. A file that fails is
 * noted and the rest go on, so the version kept is always the errand's latest. A conflict stops it and is thrown.
 */
export const changeMeasureFiles = async (
  errandId: string,
  version: number,
  measureId: string,
  files: FileChanges
): Promise<FileChangeResult> => {
  let latest = version;
  const failedUploads: string[] = [];
  for (const file of files.added) {
    try {
      latest = await uploadSupportMeasureAttachment(errandId, latest, measureId, file);
    } catch (error) {
      if (isConflict(error)) throw error;
      console.error('Failed to upload the attachment of the measure.', error);
      failedUploads.push(file.name);
    }
  }
  let removalFailed = false;
  for (const attachmentId of files.removedIds) {
    try {
      latest = await removeSupportMeasureAttachment(errandId, latest, measureId, attachmentId);
    } catch (error) {
      if (isConflict(error)) throw error;
      console.error('Failed to remove the attachment of the measure.', error);
      removalFailed = true;
    }
  }
  return { version: latest, failedUploads, removalFailed };
};

/** What to tell the handler about the files that did not go through. */
export const fileFailureMessages = ({ failedUploads, removalFailed }: FileChangeResult, t: TFunction): string[] => [
  ...(failedUploads.length > 0 ?
    [t('supporterrand:attachments.upload_failed', { count: failedUploads.length, name: failedUploads[0] })]
  : []),
  ...(removalFailed ? [t('supporterrand:attachments.remove_failed')] : []),
];
