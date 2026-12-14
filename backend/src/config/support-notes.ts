/**
 * The role written on new notes. SupportManagement requires one but does not check it against the namespace's roles.
 * Not used to filter: notes written under other roles are listed too.
 */
export const NOTE_ROLE = 'HANDLER';

/** All of an errand's notes in one page, so the type filter can work on the whole list. */
export const DEFAULT_NOTES_PAGE_SIZE = 100;
