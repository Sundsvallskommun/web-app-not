import { SupportConversationTypeEnum } from '@data-contracts/backend/data-contracts';
import {
  getSupportConversationMessages,
  getSupportConversations,
} from '@services/supportmanagement/support-conversation-service';
import { getSupportMessages } from '@services/supportmanagement/support-message-service';
import { MinaSidorConversation, useMessagesStore, useUserStore } from '@stores/index';
import { useEffect } from 'react';

import { toMinaSidorMessages, writersOf } from './conversation-messages';

/** The errand's conversations on Mina sidor (EXTERNAL), with their messages. */
const readMinaSidorConversations = async (errandId: string): Promise<MinaSidorConversation[]> => {
  const conversations = await getSupportConversations(errandId);
  const { username } = useUserStore.getState().user;
  return Promise.all(
    conversations
      .filter(({ id, type }) => !!id && type === SupportConversationTypeEnum.EXTERNAL)
      .map(async ({ id = '' }) => {
        const messages = await getSupportConversationMessages(errandId, id);
        return { id, messages: toMinaSidorMessages(messages, username), writers: writersOf(messages) };
      })
  );
};

/** Reads the errand's messages into the messages store; the list on show stays until the new one arrives. */
export const readMessages = async (errandId: string): Promise<void> => {
  try {
    const [messages, conversations] = await Promise.all([
      getSupportMessages(errandId),
      readMinaSidorConversations(errandId),
    ]);
    // An answer for an errand no longer open is dropped.
    if (useMessagesStore.getState().messages.errandId === errandId)
      useMessagesStore.getState().setMessages(errandId, messages, conversations);
  } catch (error) {
    console.error('Failed to fetch the messages of the errand.', error);
    if (useMessagesStore.getState().messages.errandId === errandId) useMessagesStore.getState().setFailed(errandId);
  }
};

/** Reads the messages of the errand open, whenever another errand is opened. A new errand, without id, has none. */
export const useReadMessages = (errandId?: string) => {
  useEffect(() => {
    if (!errandId) {
      useMessagesStore.getState().setMessages('', [], []);
      return;
    }
    useMessagesStore.getState().setLoading(errandId);
    void readMessages(errandId);
  }, [errandId]);
};
