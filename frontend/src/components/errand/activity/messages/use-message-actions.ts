'use client';

import {
  NewSupportAttachmentInputChannelEnum,
  SupportCommunication,
  SupportCommunicationAttachment,
} from '@data-contracts/backend/data-contracts';
import { uploadSupportAttachment } from '@services/supportmanagement/support-attachment-service';
import {
  getSupportMessageAttachmentFile,
  sendSupportEmail,
  sendSupportSms,
  setSupportMessageViewed,
} from '@services/supportmanagement/support-message-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useMessagesStore } from '@stores/index';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { saveFile } from '../../attachments/download-attachment';
import { MessageDraft, toHtml, toInternationalPhone } from './message-helpers';
import { isUnread, MessageThread } from './message-threads';
import { readMessages } from './read-messages';

/** Sends emails and SMS, marks threads as read and downloads attachments; the messages are read again after a send. */
export const useMessageActions = (errandId: string) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const [sending, setSending] = useState(false);
  // Files already put on the errand, so that sending again to those it failed for doesn't put them there twice.
  const uploaded = useRef(new WeakMap<File, string>());

  /** Puts the new files on the errand, once, and resolves to their ids; throws when one can't be. */
  const uploadOnce = async (files: File[]): Promise<string[]> => {
    const ids: string[] = [];
    for (const file of files) {
      const id =
        uploaded.current.get(file) ??
        (await uploadSupportAttachment(errandId, file, { channel: NewSupportAttachmentInputChannelEnum.EMAIL }));
      uploaded.current.set(file, id);
      ids.push(id);
    }
    return ids;
  };

  const sendOne = (draft: MessageDraft, recipient: string, fileIds: string[], replyTo?: string): Promise<void> => {
    const body = draft.body.trim();
    if (draft.type === 'SMS')
      return sendSupportSms(errandId, { recipient: toInternationalPhone(recipient), message: body });
    return sendSupportEmail(errandId, {
      recipients: [recipient.trim()],
      subject: draft.subject.trim(),
      message: body,
      htmlMessage: toHtml(body),
      attachmentIds: [...(draft.attachmentIds ?? []), ...fileIds],
      replyTo,
    });
  };

  /**
   * Sends a message of its own to each recipient, one at a time, as Draken does, and resolves to those it failed for.
   * `replyTo`: the id of the email answered, which keeps the reply in its thread.
   */
  const send = async (draft: MessageDraft, files: File[] = [], replyTo?: string): Promise<string[]> => {
    setSending(true);
    let fileIds: string[];
    try {
      fileIds = draft.type === 'EMAIL' ? await uploadOnce(files) : [];
    } catch (error) {
      console.error('Failed to put the files of the message on the errand.', error);
      toast({ status: 'error', message: t('supporterrand:messages.upload_failed') });
      setSending(false);
      return draft.recipients;
    }
    const failed: string[] = [];
    for (const recipient of draft.recipients) {
      try {
        await sendOne(draft, recipient, fileIds, replyTo);
      } catch (error) {
        console.error('Failed to send the message.', error);
        failed.push(recipient);
      }
    }
    const sentCount = draft.recipients.length - failed.length;
    if (sentCount > 0) toast({ status: 'success', message: t('supporterrand:messages.sent', { count: sentCount }) });
    if (failed.length > 0)
      toast({ status: 'error', message: t('supporterrand:messages.send_failed', { recipients: failed.join(', ') }) });
    if (sentCount > 0) await readMessages(errandId);
    setSending(false);
    return failed;
  };

  /** Marks the thread's unread messages as read; one that fails stays unread and is tried again next time. */
  const markRead = async (thread: MessageThread): Promise<void> => {
    const unreadIds = thread.messages
      .filter(isUnread)
      .map(({ communicationID }) => communicationID)
      .filter((id) => id !== undefined);
    const results = await Promise.allSettled(unreadIds.map((id) => setSupportMessageViewed(errandId, id, true)));
    const marked = unreadIds.filter((_id, index) => results[index]?.status === 'fulfilled');
    if (marked.length < unreadIds.length) console.error('Failed to mark messages as read.');
    useMessagesStore.getState().markViewed(marked);
  };

  const download = (message: SupportCommunication, attachment: SupportCommunicationAttachment) => {
    const name = attachment.fileName ?? t('supporterrand:attachments.unnamed');
    if (!message.communicationID || !attachment.id) return;
    getSupportMessageAttachmentFile(errandId, message.communicationID, attachment.id)
      .then((file) => {
        saveFile(file, name);
      })
      .catch((error: unknown) => {
        console.error('Failed to download the attachment.', error);
        toast({ status: 'error', message: t('supporterrand:attachments.download_failed', { name }) });
      });
  };

  return { send, sending, markRead, download };
};
