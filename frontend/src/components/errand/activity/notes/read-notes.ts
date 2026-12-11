import { getSupportNotes } from '@services/supportmanagement/support-note-service';
import { useNotesStore } from '@stores/index';
import { useEffect } from 'react';

/** Reads the errand's notes into the notes store; the list on show stays until the new one arrives. */
export const readNotes = async (errandId: string): Promise<void> => {
  try {
    const page = await getSupportNotes(errandId);
    // An answer for an errand no longer open is dropped.
    if (useNotesStore.getState().notes.errandId === errandId)
      useNotesStore.getState().setNotes(errandId, page.notes ?? []);
  } catch (error) {
    console.error('Failed to fetch the notes of the errand.', error);
    if (useNotesStore.getState().notes.errandId === errandId) useNotesStore.getState().setFailed(errandId);
  }
};

/** Reads the notes of the errand open, whenever another errand is opened. A new errand, without id, has none. */
export const useReadNotes = (errandId?: string) => {
  useEffect(() => {
    if (!errandId) {
      useNotesStore.getState().setNotes('', []);
      return;
    }
    useNotesStore.getState().setLoading(errandId);
    void readNotes(errandId);
  }, [errandId]);
};
