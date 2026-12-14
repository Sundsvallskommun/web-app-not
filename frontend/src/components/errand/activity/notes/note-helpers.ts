import {
  NewSupportNoteInput,
  SupportMetadataNoteCategory,
  SupportNote,
  SupportNoteParticipant,
  UpdateSupportNoteInput,
} from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';

/** A note SupportManagement has stored, so it can be changed: it has an id and a version to change it against. */
export type StoredNote = SupportNote & { id: string; version: number };

export const isStoredNote = (note: SupportNote): note is StoredNote => !!note.id && note.version !== undefined;

/** A note as the handler fills it in. Participants are names separated by commas. */
export interface NoteDraft {
  category: string;
  subject: string;
  participants: string;
  body: string;
}

export const emptyNoteDraft = (): NoteDraft => ({ category: '', subject: '', participants: '', body: '' });

const participantsText = (participants: SupportNoteParticipant[] = []): string =>
  participants.map(({ name }) => name).join(', ');

export const toNoteDraft = (note: SupportNote): NoteDraft => ({
  category: note.category ?? '',
  subject: note.subject ?? '',
  participants: participantsText(note.participants),
  body: note.body ?? '',
});

/** Each name between commas, trimmed, the empty ones left out. */
const participantsOf = (text: string): SupportNoteParticipant[] =>
  text
    .split(',')
    .map((name) => name.trim())
    .filter(Boolean)
    .map((name) => ({ name }));

export const newNoteInput = (draft: NoteDraft): NewSupportNoteInput => {
  const participants = participantsOf(draft.participants);
  return {
    category: draft.category,
    subject: draft.subject.trim(),
    body: draft.body.trim(),
    ...(participants.length > 0 && { participants }),
  };
};

/** What changed between the note and the draft. Participants are sent as a whole, as SupportManagement replaces them. */
export const noteChanges = (note: SupportNote, draft: NoteDraft): UpdateSupportNoteInput => {
  const saved = toNoteDraft(note);
  const participants = participantsOf(draft.participants);
  return {
    ...(draft.category !== saved.category && { category: draft.category }),
    ...(draft.subject.trim() !== saved.subject && { subject: draft.subject.trim() }),
    ...(draft.body.trim() !== saved.body && { body: draft.body.trim() }),
    ...(participantsText(participants) !== saved.participants && { participants }),
  };
};

/** The types to choose from for a note, in their order; deprecated ones only when the note already has one. */
export const noteCategoryChoices = (
  categories: SupportMetadataNoteCategory[] = [],
  current = ''
): SupportMetadataNoteCategory[] =>
  categories
    .filter(({ name, deprecated }) => !!name && (!deprecated || name === current))
    .sort((first, second) => (first.sortOrder ?? 0) - (second.sortOrder ?? 0));

/** The type's name to show, or its key when the namespace no longer has it. */
export const noteCategoryLabel = (categories: SupportMetadataNoteCategory[] = [], category?: string): string =>
  categories.find(({ name }) => name === category)?.displayName ?? category ?? '';

/** How much of a note's text is shown before the handler asks for all of it. */
const NOTE_PREVIEW_LENGTH = 500;

/** The start of a long text, cut at a word, or undefined when the text is short enough to show whole. */
export const notePreview = (text: string): string | undefined => {
  if (text.length <= NOTE_PREVIEW_LENGTH) return undefined;
  const cut = text.slice(0, NOTE_PREVIEW_LENGTH);
  const lastSpace = cut.search(/\s\S*$/);
  return `${(lastSpace > 0 ? cut.slice(0, lastSpace) : cut).trimEnd()}…`;
};

/** "9 dec 2026, 08.47". */
export const formatNoteDateTime = (dateTime: string): string => dayjs(dateTime).format('D MMM YYYY, HH.mm');

/** "Anna Andersson" → "AA". */
export const initialsOf = (name: string): string =>
  name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');

/** The ids of the files linked to the notes, so the errand's attachments can follow when they change. */
export const noteFilesOf = (notes: SupportNote[]): string =>
  notes
    .flatMap(({ attachments }) => (attachments ?? []).flatMap(({ id }) => (id ? [id] : [])))
    .sort((first, second) => first.localeCompare(second))
    .join();
