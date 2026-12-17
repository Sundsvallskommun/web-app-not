import { SupportCommunication } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

/** The errand's conversation on Mina sidor, its messages in the shape of the errand's other messages. */
export interface MinaSidorConversation {
  id: string;
  messages: SupportCommunication[];
  /** Each person who wrote, by party id: their name, or '' when it is not to be shown or not known. */
  writers: Record<string, string>;
}

/**
 * The emails, SMS and web messages of the errand open in the app, and its conversations on Mina sidor. They do not
 * change the errand's version.
 */
export type MessagesState =
  | { status: 'loading'; errandId?: string }
  | { status: 'failed'; errandId: string }
  | {
      status: 'loaded';
      errandId: string;
      messages: SupportCommunication[];
      conversations: MinaSidorConversation[];
    };

interface MessagesActions {
  setLoading: (errandId?: string) => void;
  setMessages: (errandId: string, messages: SupportCommunication[], conversations: MinaSidorConversation[]) => void;
  setFailed: (errandId: string) => void;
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
        set({ messages: { status: 'loaded', errandId, messages, conversations } });
      },
      setFailed: (errandId) => {
        set({ messages: { status: 'failed', errandId } });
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
