import {
  MarkConversationMessagesReadInput,
  SupportConversation,
  SupportConversationCreatedApiResponse,
  SupportConversationInput,
  SupportConversationInputTypeEnum,
  SupportConversationListApiResponse,
  SupportConversationMessage,
  SupportConversationMessageInput,
  SupportConversationMessagePageApiResponse,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

const conversationsPath = (errandId: string, ...subPaths: string[]): string =>
  [`supportmanagement/errands/${encodeURIComponent(errandId)}/conversations`, ...subPaths.map(encodeURIComponent)].join(
    '/'
  );

/** The most the backend gives in a page. */
const PAGE_SIZE = 100;

export const getSupportConversations = (errandId: string): Promise<SupportConversation[]> =>
  apiService.get<SupportConversationListApiResponse>(conversationsPath(errandId)).then((res) => res.data.data);

/** All of the conversation's messages, page by page, oldest first. */
export const getSupportConversationMessages = async (
  errandId: string,
  conversationId: string
): Promise<SupportConversationMessage[]> => {
  const messages: SupportConversationMessage[] = [];
  for (let page = 0; ; page++) {
    const res = await apiService.get<SupportConversationMessagePageApiResponse>(
      conversationsPath(errandId, conversationId, 'messages'),
      { params: { page, size: PAGE_SIZE, direction: 'asc' } }
    );
    const { content = [], last = true } = res.data.data;
    messages.push(...content);
    if (last || content.length === 0) return messages;
  }
};

/** The errand's conversation on Mina sidor: the one there, or a new one when there is none yet. */
export const findOrCreateExternalConversation = (errandId: string, topic: string): Promise<string> =>
  apiService
    .post<SupportConversationCreatedApiResponse>(conversationsPath(errandId), {
      topic,
      type: SupportConversationInputTypeEnum.EXTERNAL,
    } satisfies SupportConversationInput)
    .then((res) => res.data.data.id);

/** The conversation with the handlers of a related errand: the one held for the relation, or a new one. */
export const findOrCreateRelatedConversation = (errandId: string, relationId: string, topic: string): Promise<string> =>
  apiService
    .post<SupportConversationCreatedApiResponse>(conversationsPath(errandId), {
      topic,
      type: SupportConversationInputTypeEnum.INTERNAL,
      relationIds: [relationId],
    } satisfies SupportConversationInput)
    .then((res) => res.data.data.id);

/** Lists are sent as repeated fields, as the backend reads them. */
export const sendSupportConversationMessage = (
  errandId: string,
  conversationId: string,
  input: SupportConversationMessageInput
): Promise<void> => {
  const form = new FormData();
  form.append('content', input.content);
  input.attachmentIds?.forEach((attachmentId) => {
    form.append('attachmentIds', attachmentId);
  });
  // Not apiService's default application/json, which would make axios send the form as JSON.
  return apiService
    .post(conversationsPath(errandId, conversationId, 'messages'), form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then(() => undefined);
};

export const markSupportConversationMessagesRead = (
  errandId: string,
  conversationId: string,
  messageIds: string[]
): Promise<void> =>
  apiService
    .post(conversationsPath(errandId, conversationId, 'messages', 'mark-as-read'), {
      messageIds,
    } satisfies MarkConversationMessagesReadInput)
    .then(() => undefined);

export const getSupportConversationAttachmentFile = (
  errandId: string,
  conversationId: string,
  messageId: string,
  attachmentId: string
): Promise<Blob> =>
  apiService
    .get<Blob>(conversationsPath(errandId, conversationId, 'messages', messageId, 'attachments', attachmentId), {
      responseType: 'blob',
    })
    .then((res) => res.data);
