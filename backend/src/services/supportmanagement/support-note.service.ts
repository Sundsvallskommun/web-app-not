import { DEFAULT_NOTES_PAGE_SIZE, NOTE_ROLE } from '@/config/support-notes';
import { supportErrandsPath } from '@/config/supportmanagement';
import { Errand, FindNotesResponse, Note } from '@/data-contracts/supportmanagement/data-contracts';
import { NewSupportNoteInput, SupportNoteListQuery, UpdateSupportNoteInput } from '@/dtos/supportmanagement/support-note.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { idFromLocation } from '@/utils/location-id';

import { assertNotesWritable } from './support-note-rules';

/**
 * The errand's notes as SupportManagement stores them. A note has a version of its own, which a change or removal is
 * checked against; a note write leaves the errand version alone. The writer is the caller, from X-Sent-By.
 */
const notesPath = (errandId: string, ...subPaths: string[]): string => supportErrandsPath(errandId, 'errand-notes', ...subPaths);

const assertErrandOpen = async (apiService: ApiService, errandId: string, user: User): Promise<void> => {
  const res = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  assertNotesWritable(res.data);
};

export const listSupportNotes = async (
  apiService: ApiService,
  errandId: string,
  query: SupportNoteListQuery,
  user: User,
): Promise<FindNotesResponse> => {
  const params = { page: query.page ?? 1, limit: query.limit ?? DEFAULT_NOTES_PAGE_SIZE, ...(query.category && { category: query.category }) };
  const res = await apiService.get<FindNotesResponse>({ url: notesPath(errandId), params, sentBy: user });
  return res.data;
};

/** Writes the note and returns its id. */
export const createSupportNote = async (apiService: ApiService, errandId: string, input: NewSupportNoteInput, user: User): Promise<string> => {
  await assertErrandOpen(apiService, errandId, user);

  const { category, subject, body, participants } = input;
  const data: Note = { role: NOTE_ROLE, category, subject, body, ...(participants && { participants }) };
  const res = await apiService.post<unknown>({ url: notesPath(errandId), data, sentBy: user });

  const noteId = idFromLocation(res.location);
  if (!noteId) {
    throw new HttpException(502, 'SupportManagement did not say where the note was saved');
  }
  return noteId;
};

/** `ifMatch` is the version of the note the change is based on, e.g. `"3"`; SupportManagement answers 412 when it has moved on. */
export const updateSupportNote = async (
  apiService: ApiService,
  errandId: string,
  noteId: string,
  input: UpdateSupportNoteInput,
  ifMatch: string,
  user: User,
): Promise<Note> => {
  await assertErrandOpen(apiService, errandId, user);

  const res = await apiService.patch<Note>({ url: notesPath(errandId, noteId), data: input, headers: { 'If-Match': ifMatch }, sentBy: user });
  return res.data;
};

/** Files linked to the note stay on the errand. */
export const deleteSupportNote = async (apiService: ApiService, errandId: string, noteId: string, ifMatch: string, user: User): Promise<void> => {
  await assertErrandOpen(apiService, errandId, user);

  await apiService.delete<unknown>({ url: notesPath(errandId, noteId), headers: { 'If-Match': ifMatch }, sentBy: user });
};

/** Saves the file on the errand, linked to the note, and returns the attachment's id. Moves the note's version. */
export const uploadSupportNoteAttachment = async (
  apiService: ApiService,
  errandId: string,
  noteId: string,
  file: Express.Multer.File,
  user: User,
): Promise<string> => {
  await assertErrandOpen(apiService, errandId, user);

  const form = new FormData();
  form.append('attachment', new Blob([new Uint8Array(file.buffer)], { type: file.mimetype }), file.originalname);
  // An explicit multipart type: with ApiService's default application/json, axios would turn the form into JSON.
  const res = await apiService.post<unknown>({
    url: notesPath(errandId, noteId, 'attachments'),
    data: form,
    headers: { 'Content-Type': 'multipart/form-data' },
    sentBy: user,
  });

  const id = idFromLocation(res.location);
  if (!id) {
    throw new HttpException(502, 'SupportManagement did not say where the file was saved');
  }
  return id;
};

/** Unlinks the file from the note; it stays on the errand. Moves the note's version. */
export const removeSupportNoteAttachment = async (
  apiService: ApiService,
  errandId: string,
  noteId: string,
  attachmentId: string,
  user: User,
): Promise<void> => {
  await assertErrandOpen(apiService, errandId, user);

  await apiService.delete<unknown>({ url: notesPath(errandId, noteId, 'attachments', attachmentId), sentBy: user });
};
