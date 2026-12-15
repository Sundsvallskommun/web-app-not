import { getSupportMessages } from '@services/supportmanagement/support-message-service';
import { useMessagesStore } from '@stores/index';
import { useEffect } from 'react';

/** Reads the errand's messages into the messages store; the list on show stays until the new one arrives. */
export const readMessages = async (errandId: string): Promise<void> => {
  try {
    const messages = await getSupportMessages(errandId);
    // An answer for an errand no longer open is dropped.
    if (useMessagesStore.getState().messages.errandId === errandId)
      useMessagesStore.getState().setMessages(errandId, messages);
  } catch (error) {
    console.error('Failed to fetch the messages of the errand.', error);
    if (useMessagesStore.getState().messages.errandId === errandId) useMessagesStore.getState().setFailed(errandId);
  }
};

/** Reads the messages of the errand open, whenever another errand is opened. A new errand, without id, has none. */
export const useReadMessages = (errandId?: string) => {
  useEffect(() => {
    if (!errandId) {
      useMessagesStore.getState().setMessages('', []);
      return;
    }
    useMessagesStore.getState().setLoading(errandId);
    void readMessages(errandId);
  }, [errandId]);
};
