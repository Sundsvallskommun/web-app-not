import { describe, expect, it } from 'vitest';

import { NOTE_CONTEXT, SupportNoteType } from '@/config/support-notes';
import { mockUser } from '@/tests/helpers/mock-data';

import { assertNoteWriteAllowed, NoteAction } from './support-note-rules';

const openErrand = { status: 'NEW' };
const closedErrand = { status: 'SOLVED' };
const comment = { context: NOTE_CONTEXT[SupportNoteType.INTERNAL] };
const serviceNote = { context: NOTE_CONTEXT[SupportNoteType.PUBLIC] };

describe('assertNoteWriteAllowed', () => {
  it.each([NoteAction.CREATE, NoteAction.UPDATE, NoteAction.DELETE])('allows %s of a comment on an open errand', action => {
    expect(() => {
      assertNoteWriteAllowed({ action, errand: openErrand, note: comment, user: mockUser });
    }).not.toThrow();
  });

  it.each([NoteAction.CREATE, NoteAction.UPDATE, NoteAction.DELETE])('refuses %s on a closed errand', action => {
    expect(() => {
      assertNoteWriteAllowed({ action, errand: closedErrand, note: comment, user: mockUser });
    }).toThrow(expect.objectContaining({ status: 403 }));
  });

  it.each([NoteAction.UPDATE, NoteAction.DELETE])('refuses %s of a tjänsteanteckning', action => {
    expect(() => {
      assertNoteWriteAllowed({ action, errand: openErrand, note: serviceNote, user: mockUser });
    }).toThrow(expect.objectContaining({ status: 403, message: 'A tjänsteanteckning cannot be changed or removed' }));
  });

  it('allows writing a new tjänsteanteckning', () => {
    expect(() => {
      assertNoteWriteAllowed({ action: NoteAction.CREATE, errand: openErrand, user: mockUser });
    }).not.toThrow();
  });
});
