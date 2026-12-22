import { namespaceErrandsPath } from '@/config/supportmanagement';
import { Conversation, ConversationRequest, ConversationType } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { idFromLocation } from '@/utils/location-id';
import { logger } from '@/utils/logger';

import { conversationMessageRequest } from './support-conversation.service';

const conversationsOf = (namespace: string, errandId: string, ...subPaths: string[]): string =>
  namespaceErrandsPath(namespace, errandId, 'communication', 'conversations', ...subPaths);

const sameRelations = (conversation: Conversation, relationIds: string[]): boolean =>
  (conversation.relationIds ?? []).length === relationIds.length && relationIds.every(id => conversation.relationIds?.includes(id));

/** Where the message goes: an internal conversation with this topic on an errand in another namespace, held with the relation. */
export interface RelatedErrandMessage {
  namespace: string;
  errandId: string;
  relationId: string | undefined;
  topic: string;
  content: string;
  /**
   * Leave the message out when the conversation is already there: a retry of a request whose conversation was started
   * then, so its message was most likely written too.
   */
  skipIfFound?: boolean;
}

/** The errand's internal conversation with the topic and relations, started unless an earlier request did. */
const findOrStartConversation = async (
  apiService: ApiService,
  { namespace, errandId, topic }: RelatedErrandMessage,
  relationIds: string[],
  user: User,
): Promise<{ id: string | undefined; found: boolean }> => {
  const { data: conversations } = await apiService.get<Conversation[]>({ url: conversationsOf(namespace, errandId), sentBy: user });
  const existing = conversations.find(
    conversation => conversation.type === ConversationType.INTERNAL && conversation.topic === topic && sameRelations(conversation, relationIds),
  );
  if (existing?.id) {
    return { id: existing.id, found: true };
  }
  const request: ConversationRequest = { topic, type: ConversationType.INTERNAL, relationIds };
  const res = await apiService.post<unknown>({ url: conversationsOf(namespace, errandId), data: request, sentBy: user });
  return { id: idFromLocation(res.location), found: false };
};

/**
 * Writes the handler's message to an errand made in another namespace, as Draken does for a handover. The errand already
 * exists then, so a failure is logged and reported, not thrown.
 */
export const writeRelatedErrandMessage = async (apiService: ApiService, message: RelatedErrandMessage, user: User): Promise<boolean> => {
  const { namespace, errandId, relationId, content, skipIfFound } = message;
  try {
    const relationIds = relationId ? [relationId] : [];
    const conversation = await findOrStartConversation(apiService, message, relationIds, user);
    if (!conversation.id) {
      logger.error(`SupportManagement did not say where the conversation on ${namespace}/${errandId} was saved`);
      return false;
    }
    if (conversation.found && skipIfFound) {
      return true;
    }
    await apiService.post<unknown>({
      url: conversationsOf(namespace, errandId, conversation.id, 'messages'),
      ...conversationMessageRequest({ content, attachmentIds: [] }),
      sentBy: user,
    });
    return true;
  } catch (error) {
    logger.error(`The message to ${namespace}/${errandId} could not be written`, error);
    return false;
  }
};
