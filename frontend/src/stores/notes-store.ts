import { SupportNote } from '@data-contracts/backend/data-contracts';
import { __DEV__ } from '@sk-web-gui/react';
import { create } from 'zustand';
import { devtools } from 'zustand/middleware';

/**
 * The notes of the errand open in the app. They have a resource of their own and do not change the errand's version,
 * so they are held here rather than in the errand.
 */
export type NotesState =
  | { status: 'loading'; errandId?: string }
  | { status: 'failed'; errandId: string }
  | { status: 'loaded'; errandId: string; notes: SupportNote[] };

interface NotesActions {
  setLoading: (errandId?: string) => void;
  setNotes: (errandId: string, notes: SupportNote[]) => void;
  setFailed: (errandId: string) => void;
}

export const useNotesStore = create<{ notes: NotesState } & NotesActions>()(
  devtools(
    (set) => ({
      notes: { status: 'loading' },
      setLoading: (errandId) => {
        set({ notes: { status: 'loading', errandId } });
      },
      setNotes: (errandId, notes) => {
        set({ notes: { status: 'loaded', errandId, notes } });
      },
      setFailed: (errandId) => {
        set({ notes: { status: 'failed', errandId } });
      },
    }),
    { name: 'notes-store', enabled: __DEV__ }
  )
);
