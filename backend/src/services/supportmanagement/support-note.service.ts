import { DEFAULT_NOTE_SUBJECT, NOTE_CONTEXT, NOTE_ROLE, SupportNoteType } from '@/config/support-notes';
import { supportErrandsPath } from '@/config/supportmanagement';
import { CreateErrandNoteRequest, Errand, ErrandNote, UpdateErrandNoteRequest } from '@/data-contracts/supportmanagement/data-contracts';
import { NewSupportNoteInput, UpdateSupportNoteInput } from '@/dtos/supportmanagement/support-note.input';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';
import ApiService from '@/services/api.service';
import { idFromLocation } from '@/utils/location-id';

import { assertNoteWriteAllowed, NoteAction } from './support-note-rules';

const notePath = (errandId: string, noteId: string): string => supportErrandsPath(errandId, 'notes', noteId);

const getErrand = async (apiService: ApiService, errandId: string, user: User): Promise<Errand> => {
  const res = await apiService.get<Errand>({ url: supportErrandsPath(errandId), sentBy: user });
  return res.data;
};

/** The note, made sure to be one of this errand's: 404 for a note that is not, as for one that does not exist. */
const getErrandNote = async (apiService: ApiService, errandId: string, noteId: string, user: User): Promise<ErrandNote> => {
  const res = await apiService.get<ErrandNote>({ url: notePath(errandId, noteId), sentBy: user });
  if (res.data.caseId !== errandId) {
    throw new HttpException(404, 'Not found');
  }
  return res.data;
};

/** The saved note, once the errand and the rules allow the change. */
const noteToChange = async (apiService: ApiService, errandId: string, noteId: string, action: NoteAction, user: User): Promise<ErrandNote> => {
  const [errand, note] = await Promise.all([getErrand(apiService, errandId, user), getErrandNote(apiService, errandId, noteId, user)]);
  assertNoteWriteAllowed({ action, errand, note, user });
  return note;
};

/** Writes the note and returns its id. The writer is the handler, by full name, as Draken records it. */
export const createSupportNote = async (apiService: ApiService, errandId: string, input: NewSupportNoteInput, user: User): Promise<string> => {
  const errand = await getErrand(apiService, errandId, user);
  assertNoteWriteAllowed({ action: NoteAction.CREATE, errand, user });

  const data: CreateErrandNoteRequest = {
    context: NOTE_CONTEXT[input.noteType ?? SupportNoteType.INTERNAL],
    role: NOTE_ROLE,
    subject: input.subject ?? DEFAULT_NOTE_SUBJECT,
    body: input.body,
    createdBy: user.name,
    ...(input.partyId && { partyId: input.partyId }),
  };
  const res = await apiService.post<unknown>({ url: supportErrandsPath(errandId, 'notes'), data, sentBy: user });

  const noteId = idFromLocation(res.location);
  if (!noteId) {
    throw new HttpException(502, 'SupportManagement did not say where the note was saved');
  }
  return noteId;
};

/** A subject left out keeps the one the note has. */
export const updateSupportNote = async (
  apiService: ApiService,
  errandId: string,
  noteId: string,
  input: UpdateSupportNoteInput,
  user: User,
): Promise<ErrandNote> => {
  const note = await noteToChange(apiService, errandId, noteId, NoteAction.UPDATE, user);

  const data: UpdateErrandNoteRequest = {
    subject: input.subject ?? note.subject ?? DEFAULT_NOTE_SUBJECT,
    body: input.body,
    modifiedBy: user.name,
  };
  const res = await apiService.patch<ErrandNote>({ url: notePath(errandId, noteId), data, sentBy: user });
  return res.data;
};

export const deleteSupportNote = async (apiService: ApiService, errandId: string, noteId: string, user: User): Promise<void> => {
  await noteToChange(apiService, errandId, noteId, NoteAction.DELETE, user);
  await apiService.delete<unknown>({ url: notePath(errandId, noteId), sentBy: user });
};
