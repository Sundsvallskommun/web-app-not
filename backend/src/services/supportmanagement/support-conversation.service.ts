import { supportErrandsPath } from '@/config/supportmanagement';
import { Conversation, ConversationRequest, ConversationType, Errand, MessageRequest } from '@/data-contracts/supportmanagement/data-contracts';
import { SupportConversationInput, SupportConversationMessageInput } from '@/dtos/supportmanagement/support-conversation.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { assertErrandRelations } from '@/services/relations/relations.service';
import { idFromLocation } from '@/utils/location-id';

import { assertConversationAllowed } from './support-message-rules';

export const conversationsPath = (errandId: string, ...subPaths: string[]): string =>
  supportErrandsPath(errandId, 'communication', 'conversations', ...subPaths);

/** `type` is the conversation's type: the one asked for on a new conversation, the saved one for a message. */
const assertMayWrite = async (apiService: ApiService, errandId: string, type: ConversationType | undefined, user: User): Promise<void> => {
  const errand = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  assertConversationAllowed({ type, errand: errand.data });
};

const savedTypeOf = async (apiService: ApiService, errandId: string, conversationId: string, user: User): Promise<ConversationType | undefined> => {
  const res = await apiService.get<Conversation>({ url: conversationsPath(errandId, conversationId), sentBy: user });
  return res.data.type;
};

const toConversationRequest = (input: SupportConversationInput): ConversationRequest => ({
  topic: input.topic,
  type: input.type,
  ...(input.participants && { participants: input.participants }),
  ...(input.relationIds && { relationIds: input.relationIds }),
});

const sameRelations = (first: string[] = [], second: string[] = []): boolean =>
  first.length === second.length && first.every(relationId => second.includes(relationId));

/**
 * The conversation the new one would duplicate, as in Draken: an errand holds one external conversation (Mina sidor),
 * and one internal conversation per set of relations (such as a linked errand).
 */
const isSameThread =
  (input: SupportConversationInput) =>
  (conversation: Conversation): boolean =>
    conversation.type === input.type && (input.type === ConversationType.EXTERNAL || sameRelations(conversation.relationIds, input.relationIds));

/** The conversation's id, and whether it was started now rather than found on the errand already. */
interface ConversationFound {
  id: string;
  created: boolean;
}

/** The errand's conversation of this kind, started if there is none yet: so the customer sees one thread, not one per message. */
export const findOrCreateSupportConversation = async (
  apiService: ApiService,
  errandId: string,
  input: SupportConversationInput,
  user: User,
): Promise<ConversationFound> => {
  await assertMayWrite(apiService, errandId, input.type, user);

  const conversations = await apiService.get<Conversation[]>({ url: conversationsPath(errandId), sentBy: user });
  const existingId = conversations.data.find(isSameThread(input))?.id;
  if (existingId) {
    return { id: existingId, created: false };
  }

  if (input.relationIds) await assertErrandRelations(apiService, errandId, input.relationIds, user);
  const res = await apiService.post<unknown>({ url: conversationsPath(errandId), data: toConversationRequest(input), sentBy: user });

  const conversationId = idFromLocation(res.location);
  if (!conversationId) {
    throw new HttpException(502, 'SupportManagement did not say where the conversation was saved');
  }
  return { id: conversationId, created: true };
};

/** SupportManagement takes the message as a JSON part `message`, and new files as parts `attachments`. */
export const sendSupportConversationMessage = async (
  apiService: ApiService,
  errandId: string,
  conversationId: string,
  input: SupportConversationMessageInput,
  files: Express.Multer.File[] | undefined,
  user: User,
): Promise<void> => {
  await assertMayWrite(apiService, errandId, await savedTypeOf(apiService, errandId, conversationId, user), user);

  const message: MessageRequest = {
    content: input.content,
    ...(input.inReplyToMessageId && { inReplyToMessageId: input.inReplyToMessageId }),
    attachmentIds: input.attachmentIds ?? [],
  };
  await apiService.post<unknown>({
    url: conversationsPath(errandId, conversationId, 'messages'),
    ...conversationMessageRequest(message, files),
    sentBy: user,
  });
};

/** The multipart body and type of a conversation message: the message as the JSON part `message`, new files as `attachments`. */
export const conversationMessageRequest = (message: MessageRequest, files: Express.Multer.File[] = []) => {
  const form = new FormData();
  form.append('message', JSON.stringify(message));
  files.forEach(file => {
    form.append('attachments', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
  });
  // An explicit multipart type: with ApiService's default application/json, axios would turn the form into JSON.
  return { data: form, headers: { 'Content-Type': 'multipart/form-data' } };
};
