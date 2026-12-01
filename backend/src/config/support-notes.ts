/**
 * The kinds of note a handler writes. SupportManagement keeps them all as errand notes and tells them apart only by
 * the note's context, see NOTE_CONTEXT. Adding a kind is adding a member here and its context there.
 */
export enum SupportNoteType {
  /** Kommentar: internal, may be changed and removed. */
  INTERNAL = 'INTERNAL',
  /** Tjänsteanteckning: stays as written once saved. */
  PUBLIC = 'PUBLIC',
}

/**
 * A note type as its string value. A query field of a note type must be declared as `${SupportNoteType}` written out
 * in place: routing-controllers converts query values by the field's design:type, and only an inline template literal
 * is recorded as String by every compiler NOT uses (tsc, ts-node --transpile-only, SWC). An imported enum or alias is
 * recorded as Object or as the enum, and the value is then rejected or crashes the conversion.
 */
export type SupportNoteTypeValue = `${SupportNoteType}`;

/** The SupportManagement note context of each kind; the same values Draken uses, so their notes read alike. */
export const NOTE_CONTEXT: Readonly<Record<SupportNoteTypeValue, string>> = {
  [SupportNoteType.INTERNAL]: 'SUPPORT',
  [SupportNoteType.PUBLIC]: 'SERVICE_NOTE',
};

/** The kind of note a context stands for, or undefined for a context NOT does not write. */
export const noteTypeOfContext = (context: string | undefined): SupportNoteType | undefined =>
  Object.values(SupportNoteType).find(type => NOTE_CONTEXT[type] === context);

/**
 * The role written on new notes. Draken writes FIRST_LINE_SUPPORT; NOT writes HANDLER. Not used to filter: notes
 * written under other roles, Draken's included, are listed too.
 */
export const NOTE_ROLE = 'HANDLER';

export const DEFAULT_NOTE_SUBJECT = 'Anteckning';

export const DEFAULT_NOTES_PAGE_SIZE = 12;
