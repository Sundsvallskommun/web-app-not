import { noteTypeOfContext, SupportNoteType } from '@/config/support-notes';
import { CLOSED_ERRAND_STATUSES } from '@/config/supportmanagement';
import { Errand, ErrandNote } from '@/data-contracts/supportmanagement/data-contracts';
import { HttpException } from '@/exceptions/HttpException';
import { User } from '@/interfaces/users.interface';

export enum NoteAction {
  CREATE = 'CREATE',
  UPDATE = 'UPDATE',
  DELETE = 'DELETE',
}

/** What a rule may judge by. `note` is the note as saved, and is there for every action but CREATE. */
export interface NoteWrite {
  action: NoteAction;
  errand: Errand;
  note?: ErrandNote;
  user: User;
}

/** Why the write is refused, or undefined when this rule has nothing against it. */
type NoteRule = (write: NoteWrite) => string | undefined;

const errandIsOpen: NoteRule = ({ errand }) =>
  errand.status && CLOSED_ERRAND_STATUSES.has(errand.status) ? 'Notes on a closed errand cannot be written, changed or removed' : undefined;

const serviceNoteStaysAsWritten: NoteRule = ({ action, note }) =>
  action !== NoteAction.CREATE && noteTypeOfContext(note?.context) === SupportNoteType.PUBLIC
    ? 'A tjänsteanteckning cannot be changed or removed'
    : undefined;

/**
 * Every write to a note must pass all of these. A new rule - such as only the writer may change a note - is one
 * more function here.
 */
const NOTE_RULES: readonly NoteRule[] = [errandIsOpen, serviceNoteStaysAsWritten];

/** Refuses the write with 403 and the first rule's reason, if any rule has one. */
export const assertNoteWriteAllowed = (write: NoteWrite): void => {
  const reason = NOTE_RULES.map(rule => rule(write)).find(Boolean);
  if (reason) {
    throw new HttpException(403, reason);
  }
};
