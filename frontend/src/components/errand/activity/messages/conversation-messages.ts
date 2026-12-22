import {
  SupportCommunication,
  SupportCommunicationDirectionEnum,
  SupportConversationIdentifierTypeEnum as IdentifierType,
  SupportConversationMessage,
  SupportConversationMessageTypeEnum,
} from '@data-contracts/backend/data-contracts';

const isHandler = (identifier: SupportConversationMessage['createdBy'], username: string): boolean =>
  identifier?.type === IdentifierType.AdAccount && identifier.value === username;

/**
 * A message in a conversation as one of the errand's messages, as the signed-in handler (`username`) sees it, as in
 * Draken: sent when they wrote it, else received, another handler's too, and read once they have marked it so. Its
 * content may be HTML, as Mina sidor shows it as such.
 */
const toCommunication = (
  { id, createdBy, created, content, readBy, attachments }: SupportConversationMessage,
  username: string
): SupportCommunication => {
  const sent = isHandler(createdBy, username);
  return {
    communicationID: id,
    direction: sent ? SupportCommunicationDirectionEnum.OUTBOUND : SupportCommunicationDirectionEnum.INBOUND,
    sender: createdBy?.value,
    sent: created,
    htmlMessageBody: content,
    viewed: sent || !!readBy?.some(({ identifier }) => isHandler(identifier, username)),
    communicationAttachments: (attachments ?? []).map(({ id: attachmentId, fileName, mimeType }) => ({
      id: attachmentId,
      fileName,
      mimeType,
    })),
  };
};

/**
 * The people who wrote, by party id, and the name the backend found for each: '' for one it gives none, a stakeholder
 * (named from the errand), a protected identity or one not found.
 */
export const writersOf = (messages: SupportConversationMessage[]): Record<string, string> =>
  Object.fromEntries(
    messages.flatMap(({ createdBy, senderName }) =>
      createdBy?.type === IdentifierType.PartyId ? [[createdBy.value, senderName ?? '']] : []
    )
  );

/** The other handlers who wrote, by AD account, and the name the backend found for each; those without one are left out. */
export const handlerNamesOf = (messages: SupportConversationMessage[]): Record<string, string> =>
  Object.fromEntries(
    messages.flatMap(({ createdBy, senderName }) =>
      createdBy?.type === IdentifierType.AdAccount && senderName ? [[createdBy.value, senderName]] : []
    )
  );

/** The messages people wrote, without those the system adds, as the signed-in handler sees them. */
export const toConversationMessages = (
  messages: SupportConversationMessage[],
  username: string
): SupportCommunication[] =>
  messages
    .filter(({ type }) => type !== SupportConversationMessageTypeEnum.SYSTEM_CREATED)
    .map((message) => toCommunication(message, username));
