import { SupportCommunication } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

/** The emails, SMS and web messages of the errand open in the app. They do not change the errand's version. */
export type MessagesState =
  | { status: 'loading'; errandId?: string }
  | { status: 'failed'; errandId: string }
  | { status: 'loaded'; errandId: string; messages: SupportCommunication[] };

interface MessagesActions {
  setLoading: (errandId?: string) => void;
  setMessages: (errandId: string, messages: SupportCommunication[]) => void;
  setFailed: (errandId: string) => void;
  /** Marks the messages read here at once, without reading them all again. */
  markViewed: (communicationIds: string[]) => void;
}

export const useMessagesStore = create<{ messages: MessagesState } & MessagesActions>()(
  devtools(
    (set) => ({
      messages: { status: 'loading' },
      setLoading: (errandId) => {
        set({ messages: { status: 'loading', errandId } });
      },
      setMessages: (errandId, messages) => {
        set({ messages: { status: 'loaded', errandId, messages } });
      },
      setFailed: (errandId) => {
        set({ messages: { status: 'failed', errandId } });
      },
      markViewed: (communicationIds) => {
        set(({ messages }) =>
          messages.status === 'loaded' ?
            {
              messages: {
                ...messages,
                messages: messages.messages.map((message) =>
                  message.communicationID && communicationIds.includes(message.communicationID) ?
                    { ...message, viewed: true }
                  : message
                ),
              },
            }
          : { messages }
        );
      },
    }),
    { name: 'messages-store', enabled: __DEV__ }
  )
);
