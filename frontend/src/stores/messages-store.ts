import { SupportCommunication, SupportConversationTypeEnum } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

/**
 * A conversation of the errand, its messages in the shape of the errand's other messages: EXTERNAL on Mina sidor,
 * INTERNAL with the handlers of a related errand, through the relations it is held for.
 */
export interface ErrandConversation {
  id: string;
  type: SupportConversationTypeEnum;
  topic?: string;
  relationIds: string[];
  /** For an INTERNAL one, the errand at the other end of its relation, when NOT could resolve it. */
  relatedErrand?: { errandNumber: string; title?: string };
  messages: SupportCommunication[];
  /** Each person who wrote, by party id: their name, or '' when it is not to be shown or not known. */
  writers: Record<string, string>;
  /** Each other handler who wrote, by AD account, with the name found for them; those without one are left out. */
  handlers: Record<string, string>;
}

/**
 * The emails, SMS and web messages of the errand open in the app, and its conversations. They do not
 * change the errand's version.
 */
export type MessagesState =
  | { status: 'loading'; errandId?: string }
  | { status: 'failed'; errandId: string }
  | {
      status: 'loaded';
      errandId: string;
      messages: SupportCommunication[];
      conversations: ErrandConversation[];
    };

interface MessagesActions {
  setLoading: (errandId?: string) => void;
  setMessages: (errandId: string, messages: SupportCommunication[], conversations: ErrandConversation[]) => void;
  setFailed: (errandId: string) => void;
  /** Names the errands the conversations are held with, by conversation id, once they are known. */
  setRelatedErrands: (
    errandId: string,
    relatedErrands: Record<string, NonNullable<ErrandConversation['relatedErrand']>>
  ) => void;
  /** Marks the messages read here at once, without reading them all again. */
  markViewed: (messageIds: string[]) => void;
}

const markedViewed = (messages: SupportCommunication[], messageIds: string[]): SupportCommunication[] =>
  messages.map((message) =>
    message.communicationID && messageIds.includes(message.communicationID) ? { ...message, viewed: true } : message
  );

export const useMessagesStore = create<{ messages: MessagesState } & MessagesActions>()(
  devtools(
    (set) => ({
      messages: { status: 'loading' },
      setLoading: (errandId) => {
        set({ messages: { status: 'loading', errandId } });
      },
      setMessages: (errandId, messages, conversations) => {
        // The related errands named already stay, until they are named again.
        set(({ messages: shown }) => {
          const named = shown.status === 'loaded' && shown.errandId === errandId ? shown.conversations : [];
          return {
            messages: {
              status: 'loaded',
              errandId,
              messages,
              conversations: conversations.map((conversation) => ({
                ...conversation,
                relatedErrand: named.find(({ id }) => id === conversation.id)?.relatedErrand,
              })),
            },
          };
        });
      },
      setFailed: (errandId) => {
        set({ messages: { status: 'failed', errandId } });
      },
      setRelatedErrands: (errandId, relatedErrands) => {
        set(({ messages }) =>
          messages.status === 'loaded' && messages.errandId === errandId ?
            {
              messages: {
                ...messages,
                conversations: messages.conversations.map((conversation) => ({
                  ...conversation,
                  relatedErrand: relatedErrands[conversation.id] ?? conversation.relatedErrand,
                })),
              },
            }
          : { messages }
        );
      },
      markViewed: (messageIds) => {
        set(({ messages }) =>
          messages.status === 'loaded' ?
            {
              messages: {
                ...messages,
                messages: markedViewed(messages.messages, messageIds),
                conversations: messages.conversations.map((conversation) => ({
                  ...conversation,
                  messages: markedViewed(conversation.messages, messageIds),
                })),
              },
            }
          : { messages }
        );
      },
    }),
    { name: 'messages-store', enabled: __DEV__ }
  )
);
