import {
  NewSupportNoteInput,
  SupportAttachmentCreatedApiResponse,
  SupportNote,
  SupportNoteApiResponse,
  SupportNoteCreatedApiResponse,
  SupportNotePage,
  SupportNotePageApiResponse,
  UpdateSupportNoteInput,
} from '@data-contracts/backend/data-contracts';
import { apiService } from '@services/api-service';

const notesPath = (errandId: string, ...subPaths: string[]): string =>
  [`supportmanagement/errands/${encodeURIComponent(errandId)}/notes`, ...subPaths.map(encodeURIComponent)].join('/');

/**
 * A change or removal is sent against the note's own version; a note changed since `version` was read refuses it with
 * 412. Note writes leave the errand's version alone.
 */
const ifMatch = (version: number) => ({ headers: { 'If-Match': `"${String(version)}"` } });

/** The errand's notes, newest first, all of them in one page. */
export const getSupportNotes = (errandId: string): Promise<SupportNotePage> =>
  apiService.get<SupportNotePageApiResponse>(notesPath(errandId)).then((res) => res.data.data);

/** Resolves to the new note's id. */
export const createSupportNote = (errandId: string, input: NewSupportNoteInput): Promise<string> =>
  apiService.post<SupportNoteCreatedApiResponse>(notesPath(errandId), input).then((res) => res.data.data.id);

/** Send only the fields that change. */
export const updateSupportNote = (
  errandId: string,
  noteId: string,
  version: number,
  changes: UpdateSupportNoteInput
): Promise<SupportNote> =>
  apiService
    .patch<SupportNoteApiResponse>(notesPath(errandId, noteId), changes, ifMatch(version))
    .then((res) => res.data.data);

export const deleteSupportNote = (errandId: string, noteId: string, version: number): Promise<void> =>
  apiService.delete(notesPath(errandId, noteId), ifMatch(version)).then(() => undefined);

/** Saves the file on the errand, linked to the note. */
export const uploadSupportNoteAttachment = (errandId: string, noteId: string, file: File): Promise<void> => {
  const form = new FormData();
  form.append('file', file, file.name);
  // Not apiService's default application/json, which would make axios send the form as JSON.
  return apiService
    .post<SupportAttachmentCreatedApiResponse>(notesPath(errandId, noteId, 'attachments'), form, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    .then(() => undefined);
};

/** Unlinks the file from the note; it stays on the errand. */
export const removeSupportNoteAttachment = (errandId: string, noteId: string, attachmentId: string): Promise<void> =>
  apiService.delete(notesPath(errandId, noteId, 'attachments', attachmentId)).then(() => undefined);
