import { describe, expect, it } from 'vitest';

import {
  initialsOf,
  newNoteInput,
  noteCategoryChoices,
  noteCategoryLabel,
  noteChanges,
  notePreview,
} from './note-helpers';

const categories = [
  { name: 'MEETING', displayName: 'Möte', sortOrder: 2 },
  { name: 'PHONE_CALL', displayName: 'Telefonsamtal', sortOrder: 1 },
  { name: 'OLD', displayName: 'Gammal', sortOrder: 3, deprecated: true },
];

describe('newNoteInput', () => {
  it('sends the note trimmed, with each name between commas as a participant', () => {
    expect(
      newNoteInput({
        category: 'MEETING',
        subject: ' Uppstart ',
        participants: 'Kim Testsson, ,  Alex Prov ',
        body: ' Hej ',
      })
    ).toEqual({
      category: 'MEETING',
      subject: 'Uppstart',
      body: 'Hej',
      participants: [{ name: 'Kim Testsson' }, { name: 'Alex Prov' }],
    });
  });

  it('leaves the participants out when there are none', () => {
    expect(
      newNoteInput({ category: 'MEETING', subject: 'Uppstart', participants: ' ', body: 'Hej' })
    ).not.toHaveProperty('participants');
  });
});

describe('noteChanges', () => {
  const saved = {
    category: 'MEETING',
    subject: 'Uppstart',
    body: 'Hej',
    participants: [{ name: 'Kim Testsson' }],
  };

  it('sends only what changed', () => {
    expect(
      noteChanges(saved, { category: 'PHONE_CALL', subject: 'Uppstart', participants: 'Kim Testsson', body: 'Hej' })
    ).toEqual({ category: 'PHONE_CALL' });
  });

  it('sends the participants as a whole when they change, an empty list to remove them all', () => {
    expect(noteChanges(saved, { category: 'MEETING', subject: 'Uppstart', participants: '', body: 'Hej' })).toEqual({
      participants: [],
    });
  });
});

describe('noteCategoryChoices', () => {
  it('offers the types in their order, without the deprecated ones', () => {
    expect(noteCategoryChoices(categories).map(({ name }) => name)).toEqual(['PHONE_CALL', 'MEETING']);
  });

  it('keeps a deprecated type the note already has', () => {
    expect(noteCategoryChoices(categories, 'OLD').map(({ name }) => name)).toEqual(['PHONE_CALL', 'MEETING', 'OLD']);
  });
});

describe('noteCategoryLabel', () => {
  it("shows the type's name, or its key when the namespace no longer has it", () => {
    expect(noteCategoryLabel(categories, 'MEETING')).toBe('Möte');
    expect(noteCategoryLabel(categories, 'GONE')).toBe('GONE');
  });
});

describe('notePreview', () => {
  it('leaves a short text whole', () => {
    expect(notePreview('Ringde kunden.')).toBeUndefined();
  });

  it('cuts a long text at a word', () => {
    const preview = notePreview('ord '.repeat(200)) ?? '';
    expect(preview.length).toBeLessThanOrEqual(501);
    expect(preview).toMatch(/ord…$/);
  });
});

describe('initialsOf', () => {
  it('takes the first letter of the first two names', () => {
    expect(initialsOf('Anna Maria Andersson')).toBe('AM');
    expect(initialsOf('kim01tes')).toBe('K');
  });
});
