'use client';

import {
  NewSupportAttachmentInputChannelEnum,
  SupportCommunicationAttachment,
  SupportErrandAttachment,
} from '@data-contracts/backend/data-contracts';
import {
  deleteSupportAttachment,
  updateSupportAttachmentPurpose,
  uploadSupportAttachment,
} from '@services/supportmanagement/support-attachment-service';
import { useSnackbar } from '@sk-web-gui/react';
import axios from 'axios';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { downloadAttachment } from './download-attachment';

/** A file picked for upload, with the channel ('' until chosen) and purpose ('' for none) chosen for it. */
export interface PendingFile {
  key: string;
  file: File;
  channel: NewSupportAttachmentInputChannelEnum | '';
  purposeId: string;
  /** The last try to upload it failed. */
  failed?: boolean;
}

/** SupportManagement refuses to delete an attachment that something else on the errand keeps. */
const IN_USE_STATUS = 409;

/** What else on the errand holds files, which SupportManagement then won't remove. */
export interface FileHolders {
  /** The files of the errand's messages. */
  messageFiles?: SupportCommunicationAttachment[];
  /** Ids of the files linked to the errand's notes. */
  noteFileIds?: string[];
}

/** Uploads, changes and removes the errand's attachments, says how it went, and has the list read again. */
export const useAttachmentActions = (
  errandId: string,
  reload: () => void,
  { messageFiles = [], noteFileIds = [] }: FileHolders = {}
) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const [saving, setSaving] = useState(false);

  const nameOf = (attachment: SupportErrandAttachment) => attachment.fileName ?? t('supporterrand:attachments.unnamed');

  /** Runs one change with `saving` set, then reads the list again whether or not it went through. */
  const change = async <T>(run: () => Promise<T>): Promise<T> => {
    setSaving(true);
    try {
      return await run();
    } finally {
      setSaving(false);
      reload();
    }
  };

  const download = async (attachment: SupportErrandAttachment): Promise<void> => {
    if (!attachment.id) return;
    try {
      await downloadAttachment(errandId, attachment.id, nameOf(attachment));
    } catch (error) {
      console.error('Failed to download the attachment.', error);
      toast({ status: 'error', message: t('supporterrand:attachments.download_failed', { name: nameOf(attachment) }) });
    }
  };

  /** Why the attachment couldn't be removed, as the key of the text that says so. */
  const removalFailure = (error: unknown, attachment: SupportErrandAttachment) => {
    if (axios.isAxiosError(error) && error.response?.status === IN_USE_STATUS)
      return attachment.id && noteFileIds.includes(attachment.id) ? 'remove_note' : 'remove_in_use';
    // SupportManagement's copy of a message's own file shares its data, and removing it fails; known only by name.
    if (attachment.fileName && messageFiles.some(({ fileName }) => fileName === attachment.fileName))
      return 'remove_message';
    return 'remove_failed';
  };

  /** Resolves to whether the attachment is gone. */
  const remove = (attachment: SupportErrandAttachment): Promise<boolean> =>
    change(async () => {
      if (!attachment.id) return false;
      // A file sent from the errand is linked to the message; SupportManagement would answer 500, so it isn't asked.
      if (messageFiles.some(({ id }) => id === attachment.id)) {
        toast({ status: 'error', message: t('supporterrand:attachments.remove_message') });
        return false;
      }
      try {
        await deleteSupportAttachment(errandId, attachment.id);
        toast({ status: 'success', message: t('supporterrand:attachments.removed') });
        return true;
      } catch (error) {
        toast({ status: 'error', message: t(`supporterrand:attachments.${removalFailure(error, attachment)}`) });
        return false;
      }
    });

  /** Resolves to whether the purpose was saved. */
  const setPurpose = (attachment: SupportErrandAttachment, purposeId: string): Promise<boolean> =>
    change(async () => {
      if (!attachment.id) return false;
      try {
        await updateSupportAttachmentPurpose(errandId, attachment.id, purposeId);
        toast({ status: 'success', message: t('supporterrand:attachments.purpose_saved') });
        return true;
      } catch {
        toast({ status: 'error', message: t('supporterrand:attachments.purpose_failed') });
        return false;
      }
    });

  /**
   * Uploads the files one at a time, so the backend holds one file in memory at a time and a failure is the file's
   * own. Resolves to the files that failed, marked so, for the handler to try again.
   */
  const upload = (files: PendingFile[]): Promise<PendingFile[]> =>
    change(async () => {
      const failed: PendingFile[] = [];
      for (const pending of files) {
        try {
          if (!pending.channel) throw new Error('No channel chosen for the attachment.');
          await uploadSupportAttachment(errandId, pending.file, {
            channel: pending.channel,
            purposeId: pending.purposeId || undefined,
          });
        } catch (error) {
          console.error('Failed to upload the attachment.', error);
          failed.push({ ...pending, failed: true });
        }
      }
      const uploaded = files.filter((pending) => !failed.some((failure) => failure.key === pending.key));
      if (uploaded.length > 0)
        toast({
          status: 'success',
          message: t('supporterrand:attachments.uploaded', { count: uploaded.length, name: uploaded[0]?.file.name }),
        });
      if (failed.length > 0)
        toast({
          status: 'error',
          message: t('supporterrand:attachments.upload_failed', { count: failed.length, name: failed[0]?.file.name }),
        });
      return failed;
    });

  return { saving, download, remove, setPurpose, upload };
};
