'use client';

import {
  NewSupportAttachmentInputChannelEnum as AttachmentChannel,
  SupportCommunication,
  SupportCommunicationAttachment,
} from '@data-contracts/backend/data-contracts';
import { uploadSupportAttachment } from '@services/supportmanagement/support-attachment-service';
import {
  findOrCreateExternalConversation,
  findOrCreateRelatedConversation,
  getSupportConversationAttachmentFile,
  markSupportConversationMessagesRead,
  sendSupportConversationMessage,
} from '@services/supportmanagement/support-conversation-service';
import {
  getSupportMessageAttachmentFile,
  sendSupportEmail,
  sendSupportSms,
  sendSupportWebMessage,
  setSupportMessageViewed,
} from '@services/supportmanagement/support-message-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useMessagesStore } from '@stores/index';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { saveFile } from '../../attachments/download-attachment';
import {
  hasRecipients,
  MessageDraft,
  NewMessageType,
  takesFiles,
  toHtml,
  toInternationalPhone,
} from './message-helpers';
import { isUnread, MessageThread } from './message-threads';
import { readMessages } from './read-messages';

/** `failed`: the recipients it failed for; `sent`: whether it went everywhere it was to go. */
export interface SendOutcome {
  sent: boolean;
  failed: string[];
}

/** How a file sent along is saved on the errand. */
const FILE_CHANNEL: Record<Exclude<NewMessageType, 'SMS'>, AttachmentChannel> = {
  EMAIL: AttachmentChannel.EMAIL,
  WEB_MESSAGE: AttachmentChannel.ESERVICE,
  MINA_SIDOR: AttachmentChannel.MY_PAGES,
  RELATED_ERRAND: AttachmentChannel.WEB_UI,
};

/** As Draken names the conversation; the backend finds the errand's one whatever its topic. */
const MINA_SIDOR_TOPIC = 'Mina sidor';

/**
 * Sends emails, SMS, web messages and messages on Mina sidor, marks threads as read and downloads attachments; the
 * messages are read again after a send.
 */
export const useMessageActions = (errandId: string) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const [sending, setSending] = useState(false);
  // Files already put on the errand, so that sending again to those it failed for doesn't put them there twice.
  const uploaded = useRef(new WeakMap<File, string>());

  /** Puts the new files on the errand, once, and resolves to their ids; throws when one can't be. */
  const uploadOnce = async (files: File[], type: NewMessageType): Promise<string[]> => {
    if (type === 'SMS') return [];
    const ids: string[] = [];
    for (const file of files) {
      const id =
        uploaded.current.get(file) ?? (await uploadSupportAttachment(errandId, file, { channel: FILE_CHANNEL[type] }));
      uploaded.current.set(file, id);
      ids.push(id);
    }
    return ids;
  };

  /** `replyTo`: the email answered, which keeps the reply in its thread, or the conversation it is written in. */
  const sendOne = async (draft: MessageDraft, recipient: string, fileIds: string[], replyTo?: string) => {
    const body = draft.body.trim();
    const attachmentIds = takesFiles(draft.type) ? [...(draft.attachmentIds ?? []), ...fileIds] : [];
    switch (draft.type) {
      case 'SMS':
        return sendSupportSms(errandId, { recipient: toInternationalPhone(recipient), message: body });
      case 'WEB_MESSAGE':
        return sendSupportWebMessage(errandId, { message: body, attachmentIds });
      case 'MINA_SIDOR': {
        const conversationId = replyTo ?? (await findOrCreateExternalConversation(errandId, MINA_SIDOR_TOPIC));
        // Mina sidor shows the message as HTML.
        return sendSupportConversationMessage(errandId, conversationId, { content: toHtml(body), attachmentIds });
      }
      case 'RELATED_ERRAND': {
        const { relation } = draft;
        const conversationId =
          replyTo ?? (relation && (await findOrCreateRelatedConversation(errandId, relation.id, relation.topic)));
        if (!conversationId) throw new Error('A message to a related errand needs its relation.');
        // Draken shows it as HTML, as Mina sidor does.
        return sendSupportConversationMessage(errandId, conversationId, { content: toHtml(body), attachmentIds });
      }
      case 'EMAIL':
        return sendSupportEmail(errandId, {
          recipients: [recipient.trim()],
          subject: draft.subject.trim(),
          message: body,
          htmlMessage: draft.htmlBody ?? toHtml(body),
          attachmentIds,
          replyTo,
        });
    }
  };

  /**
   * Sends an email or SMS of its own to each recipient, one at a time, as Draken does; a web message or a message on
   * Mina sidor goes once, to the e-service or the case owners.
   */
  const send = async (draft: MessageDraft, files: File[] = [], replyTo?: string): Promise<SendOutcome> => {
    const targets = hasRecipients(draft.type) ? draft.recipients : [''];
    setSending(true);
    let fileIds: string[];
    try {
      fileIds = await uploadOnce(files, draft.type);
    } catch (error) {
      console.error('Failed to put the files of the message on the errand.', error);
      toast({ status: 'error', message: t('supporterrand:messages.upload_failed') });
      setSending(false);
      return { sent: false, failed: draft.recipients };
    }
    const failed: string[] = [];
    for (const target of targets) {
      try {
        await sendOne(draft, target, fileIds, replyTo);
      } catch (error) {
        console.error('Failed to send the message.', error);
        failed.push(target);
      }
    }
    const sentCount = targets.length - failed.length;
    if (sentCount > 0) toast({ status: 'success', message: t('supporterrand:messages.sent', { count: sentCount }) });
    if (failed.length > 0)
      toast({
        status: 'error',
        message:
          hasRecipients(draft.type) ?
            t('supporterrand:messages.send_failed', { recipients: failed.join(', ') })
          : t('supporterrand:messages.send_failed_channel', {
              channel: t(`supporterrand:messages.type.${draft.type}`),
            }),
      });
    if (sentCount > 0) await readMessages(errandId);
    setSending(false);
    return { sent: failed.length === 0, failed: failed.filter(Boolean) };
  };

  /** Marks the thread's unread messages as read; one that fails stays unread and is tried again next time. */
  const markRead = async (thread: MessageThread): Promise<void> => {
    const unreadIds = thread.messages
      .filter(isUnread)
      .map(({ communicationID }) => communicationID)
      .filter((id) => id !== undefined);
    if (unreadIds.length === 0) return;
    const { conversationId } = thread;
    if (conversationId) {
      try {
        await markSupportConversationMessagesRead(errandId, conversationId, unreadIds);
        useMessagesStore.getState().markViewed(unreadIds);
      } catch (error) {
        console.error('Failed to mark messages as read.', error);
      }
      return;
    }
    const results = await Promise.allSettled(unreadIds.map((id) => setSupportMessageViewed(errandId, id, true)));
    const marked = unreadIds.filter((_id, index) => results[index]?.status === 'fulfilled');
    if (marked.length < unreadIds.length) console.error('Failed to mark messages as read.');
    useMessagesStore.getState().markViewed(marked);
  };

  const download = (
    thread: MessageThread,
    message: SupportCommunication,
    attachment: SupportCommunicationAttachment
  ) => {
    const name = attachment.fileName ?? t('supporterrand:attachments.unnamed');
    const { communicationID } = message;
    if (!communicationID || !attachment.id) return;
    const file =
      thread.conversationId ?
        getSupportConversationAttachmentFile(errandId, thread.conversationId, communicationID, attachment.id)
      : getSupportMessageAttachmentFile(errandId, communicationID, attachment.id);
    file
      .then((blob) => {
        saveFile(blob, name);
      })
      .catch((error: unknown) => {
        console.error('Failed to download the attachment.', error);
        toast({ status: 'error', message: t('supporterrand:attachments.download_failed', { name }) });
      });
  };

  return { send, sending, markRead, download };
};
