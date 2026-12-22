import { casedataErrandsPath } from '@/config/casedata';
import { namespaceErrandsPath } from '@/config/supportmanagement';
import { Identifier } from '@/data-contracts/case-data/data-contracts';
import { Conversation, ConversationRequest, ConversationType, MessageRequest } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { idFromLocation } from '@/utils/location-id';
import { logger } from '@/utils/logger';

import { conversationMessageRequest } from './support-conversation.service';

/** The conversations of an errand in a SupportManagement namespace. */
export const supportConversationsPath = (namespace: string, errandId: string): string =>
  namespaceErrandsPath(namespace, errandId, 'communication', 'conversations');

/** The conversations of an errand in a Casedata namespace, which Casedata keeps as SupportManagement does. */
export const casedataConversationsPath = (namespace: string, errandId: number): string =>
  casedataErrandsPath(namespace, String(errandId), 'communication', 'conversations');

const sameRelations = (conversation: Conversation, relationIds: string[]): boolean =>
  (conversation.relationIds ?? []).length === relationIds.length && relationIds.every(id => conversation.relationIds?.includes(id));

/**
 * Where the message goes: an internal conversation with this topic on an errand in another namespace, held with the
 * relation. SupportManagement and Casedata take conversations alike, so the errand is named by its conversations path.
 */
export interface RelatedErrandMessage {
  /** From `supportConversationsPath` or `casedataConversationsPath`. */
  conversationsUrl: string;
  relationId: string | undefined;
  topic: string;
  content: string;
  /**
   * Leave the message out when the conversation is already there: a retry of a request whose conversation was started
   * then, so its message was most likely written too.
   */
  skipIfFound?: boolean;
  /** Who wrote it, for Casedata, which names the writer in the message as Draken does; SupportManagement takes X-Sent-By. */
  createdBy?: Identifier;
}

/** The errand's internal conversation with the topic and relations, started unless an earlier request did. */
const findOrStartConversation = async (
  apiService: ApiService,
  { conversationsUrl, topic }: RelatedErrandMessage,
  relationIds: string[],
  user: User,
): Promise<{ id: string | undefined; found: boolean }> => {
  const { data: conversations } = await apiService.get<Conversation[]>({ url: conversationsUrl, sentBy: user });
  const existing = conversations.find(
    conversation => conversation.type === ConversationType.INTERNAL && conversation.topic === topic && sameRelations(conversation, relationIds),
  );
  if (existing?.id) {
    return { id: existing.id, found: true };
  }
  const request: ConversationRequest = { topic, type: ConversationType.INTERNAL, relationIds };
  const res = await apiService.post<unknown>({ url: conversationsUrl, data: request, sentBy: user });
  return { id: idFromLocation(res.location), found: false };
};

/**
 * Writes the handler's message to an errand made in another namespace, as Draken does for a handover. The errand already
 * exists then, so a failure is logged and reported, not thrown.
 */
export const writeRelatedErrandMessage = async (apiService: ApiService, message: RelatedErrandMessage, user: User): Promise<boolean> => {
  const { conversationsUrl, relationId, content, skipIfFound, createdBy } = message;
  try {
    const relationIds = relationId ? [relationId] : [];
    const conversation = await findOrStartConversation(apiService, message, relationIds, user);
    if (!conversation.id) {
      logger.error(`The conversation at ${conversationsUrl} was saved, but not said where`);
      return false;
    }
    if (conversation.found && skipIfFound) {
      return true;
    }
    const request: MessageRequest & { createdBy?: Identifier } = { content, attachmentIds: [], ...(createdBy && { createdBy }) };
    await apiService.post<unknown>({
      url: `${conversationsUrl}/${conversation.id}/messages`,
      ...conversationMessageRequest(request),
      sentBy: user,
    });
    return true;
  } catch (error) {
    logger.error(`The message to ${conversationsUrl} could not be written`, error);
    return false;
  }
};
