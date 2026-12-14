'use client';

import {
  createSupportNote,
  deleteSupportNote,
  removeSupportNoteAttachment,
  updateSupportNote,
  uploadSupportNoteAttachment,
} from '@services/supportmanagement/support-note-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MeasureFiles } from '../../measures/use-measure-actions';
import { isConflict } from '../../save/use-save-errand';
import { newNoteInput, noteChanges, NoteDraft, StoredNote } from './note-helpers';
import { readNotes } from './read-notes';

export type NoteOutcome = 'saved' | 'conflict' | 'failed';

const NO_FILES: MeasureFiles = { added: [], removedIds: [] };

/**
 * Adds, changes and removes the errand's notes, says how it went, and reads the notes again after each write. A note
 * changed by someone else since it was read is refused (412), and the notes read again hold it as it is now.
 */
export const useNoteActions = (errandId: string) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const [saving, setSaving] = useState(false);

  /** Adds and removes the note's files one at a time; a file that fails is told about and the rest go on. */
  const changeFiles = async (noteId: string, files: MeasureFiles): Promise<void> => {
    const failedUploads: string[] = [];
    for (const file of files.added) {
      try {
        await uploadSupportNoteAttachment(errandId, noteId, file);
      } catch (error) {
        console.error('Failed to upload the attachment of the note.', error);
        failedUploads.push(file.name);
      }
    }
    let removalFailed = false;
    for (const attachmentId of files.removedIds) {
      try {
        await removeSupportNoteAttachment(errandId, noteId, attachmentId);
      } catch (error) {
        console.error('Failed to remove the attachment of the note.', error);
        removalFailed = true;
      }
    }
    if (failedUploads.length > 0)
      toast({
        status: 'error',
        message: t('supporterrand:attachments.upload_failed', { count: failedUploads.length, name: failedUploads[0] }),
      });
    if (removalFailed) toast({ status: 'error', message: t('supporterrand:attachments.remove_failed') });
  };

  const run = async (
    write: () => Promise<void>,
    messages: { success: string; failure: string },
    { tellConflict = true } = {}
  ): Promise<NoteOutcome> => {
    setSaving(true);
    try {
      await write();
      toast({ status: 'success', message: messages.success });
      return 'saved';
    } catch (error) {
      if (isConflict(error)) {
        if (tellConflict) toast({ status: 'error', message: t('supporterrand:notes.conflict') });
        return 'conflict';
      }
      console.error('Failed to save the note.', error);
      toast({ status: 'error', message: messages.failure });
      return 'failed';
    } finally {
      setSaving(false);
      await readNotes(errandId);
    }
  };

  const add = (draft: NoteDraft, files: MeasureFiles = NO_FILES) =>
    run(
      async () => {
        const noteId = await createSupportNote(errandId, newNoteInput(draft));
        await changeFiles(noteId, files);
      },
      { success: t('supporterrand:notes.added'), failure: t('supporterrand:notes.failed') }
    );

  /**
   * Saves what the handler changed since the note was opened; nothing changed saves nothing. `version` is the one to
   * save against: the note's own, or after a conflict the one read since, to write over what someone else changed. A
   * conflict is left to the dialog to tell, as it keeps what the handler wrote.
   */
  const change = (
    note: StoredNote,
    draft: NoteDraft,
    files: MeasureFiles = NO_FILES,
    version: number = note.version
  ): Promise<NoteOutcome> => {
    const changes = noteChanges(note, draft);
    const changesFields = Object.keys(changes).length > 0;
    if (!changesFields && files.added.length === 0 && files.removedIds.length === 0) return Promise.resolve('saved');
    return run(
      async () => {
        if (changesFields) await updateSupportNote(errandId, note.id, version, changes);
        await changeFiles(note.id, files);
      },
      { success: t('supporterrand:notes.saved'), failure: t('supporterrand:notes.failed') },
      { tellConflict: false }
    );
  };

  /** Its files stay on the errand. */
  const remove = (note: StoredNote) =>
    run(() => deleteSupportNote(errandId, note.id, note.version), {
      success: t('supporterrand:notes.removed'),
      failure: t('supporterrand:notes.remove_failed'),
    });

  return { saving, add, change, remove };
};
