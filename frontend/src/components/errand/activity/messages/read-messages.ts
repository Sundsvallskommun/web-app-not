import {
  ErrandRelation,
  SupportConversation,
  SupportConversationTypeEnum,
} from '@data-contracts/backend/data-contracts';
import {
  getSupportConversationMessages,
  getSupportConversations,
} from '@services/supportmanagement/support-conversation-service';
import { getSupportMessages } from '@services/supportmanagement/support-message-service';
import { getErrandRelations } from '@services/supportmanagement/support-relation-service';
import { ErrandConversation, useMessagesStore, useUserStore } from '@stores/index';
import { useEffect } from 'react';

import { handlerNamesOf, toConversationMessages, writersOf } from './conversation-messages';

const isReadable = (
  conversation: SupportConversation
): conversation is SupportConversation & { id: string; type: SupportConversationTypeEnum } =>
  !!conversation.id && !!conversation.type;

/**
 * The relations, to name the errands INTERNAL conversations are held with; none when there are no such conversations.
 * A failure only leaves them unnamed.
 */
const readRelations = async (errandId: string, conversations: ErrandConversation[]): Promise<ErrandRelation[]> => {
  if (!conversations.some(({ type }) => type === SupportConversationTypeEnum.INTERNAL)) return [];
  try {
    return await getErrandRelations(errandId);
  } catch (error) {
    console.error('Failed to fetch the relations that name the conversations.', error);
    return [];
  }
};

/** The errand at the other end of any of the conversation's relations, as far as NOT could read it. */
const relatedErrandOf = (relationIds: string[], relations: ErrandRelation[]): ErrandConversation['relatedErrand'] => {
  const relation = relations.find(({ id, relatedErrand }) => relationIds.includes(id) && relatedErrand?.errandNumber);
  const errandNumber = relation?.relatedErrand?.errandNumber;
  return errandNumber ? { errandNumber, title: relation.relatedTitle } : undefined;
};

/** The errand's conversations, on Mina sidor and with related errands, with their messages; not yet the related errands. */
const readErrandConversations = async (errandId: string): Promise<ErrandConversation[]> => {
  const conversations = (await getSupportConversations(errandId)).filter(isReadable);
  const { username } = useUserStore.getState().user;
  const read = await Promise.all(
    conversations.map(async (conversation) => ({
      conversation,
      messages: await getSupportConversationMessages(errandId, conversation.id),
    }))
  );
  return read.map(({ conversation: { id, type, topic, relationIds = [] }, messages }) => ({
    id,
    type,
    topic,
    relationIds,
    messages: toConversationMessages(messages, username),
    writers: writersOf(messages),
    handlers: handlerNamesOf(messages),
  }));
};

/** Names the errands the conversations are held with, once the relations, which are slow to read, have come. */
const nameRelatedErrands = async (errandId: string, conversations: ErrandConversation[]): Promise<void> => {
  const relations = await readRelations(errandId, conversations);
  const relatedErrands = Object.fromEntries(
    conversations.flatMap(({ id, relationIds }) => {
      const relatedErrand = relatedErrandOf(relationIds, relations);
      return relatedErrand ? [[id, relatedErrand] as const] : [];
    })
  );
  useMessagesStore.getState().setRelatedErrands(errandId, relatedErrands);
};

/**
 * Reads the errand's messages into the messages store; the list on show stays until the new one arrives. The related
 * errands are named afterwards, so the messages need not wait for them.
 */
export const readMessages = async (errandId: string): Promise<void> => {
  try {
    const [messages, conversations] = await Promise.all([
      getSupportMessages(errandId),
      readErrandConversations(errandId),
    ]);
    // An answer for an errand no longer open is dropped.
    if (useMessagesStore.getState().messages.errandId !== errandId) return;
    useMessagesStore.getState().setMessages(errandId, messages, conversations);
    void nameRelatedErrands(errandId, conversations);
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
