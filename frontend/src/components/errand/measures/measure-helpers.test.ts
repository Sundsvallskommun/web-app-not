import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import {
  emptyMeasureDraft,
  measureChanges,
  measureFilesOf,
  newMeasureInput,
  todoDate,
  todosOf,
  withMeasure,
} from './measure-helpers';

const todo = (id: string, extra: object = {}) => ({ id, type: 'INTERNAL', title: id, status: 'ACTIVE', ...extra });

describe('todosOf', () => {
  it('keeps only the to-dos, the ones left first by due date, those without a date last, then the done', () => {
    const errand = {
      measures: [
        todo('done', { status: 'COMPLETED', dueAt: '2026-12-01T00:00:00+01:00' }),
        todo('undated'),
        { id: 'customer', type: 'EXTERNAL', title: 'customer' },
        todo('later', { dueAt: '2026-12-20T00:00:00+01:00' }),
        todo('sooner', { dueAt: '2026-12-10T00:00:00+01:00' }),
      ],
    };

    expect(todosOf(errand).map(({ id }) => id)).toEqual(['sooner', 'later', 'undated', 'done']);
  });

  it('has none for a new errand', () => {
    expect(todosOf(undefined)).toEqual([]);
  });
});

describe('measureFilesOf', () => {
  it("lists the ids of every measure's files in order, leaving out files without an id", () => {
    const errand = {
      measures: [
        todo('one', { attachments: [{ id: 'file-b' }, {}] }),
        todo('two', { type: 'EXTERNAL', attachments: [{ id: 'file-a' }] }),
        todo('three'),
      ],
    };
    expect(measureFilesOf(errand)).toBe('file-a,file-b');
  });

  it('is empty without an errand', () => {
    expect(measureFilesOf(undefined)).toBe('');
  });
});

describe('todoDate', () => {
  const thisYear = String(dayjs().year());
  const nextYear = String(dayjs().year() + 1);
  // In local time, as the handler's browser reads them, so the tests hold in any time zone (CI runs in UTC).
  const due = dayjs(`${thisYear}-01-15`).format();
  const completed = dayjs(`${thisYear}-01-09T10:00:00`).format();

  it('shows when an open to-do is due, leaving out the year when it is this year', () => {
    expect(todoDate(todo('open', { dueAt: due, completedAt: completed }))).toEqual({ kind: 'due', date: '15 Jan' });
    expect(todoDate(todo('open', { dueAt: dayjs(`${nextYear}-01-15`).format() }))).toEqual({
      kind: 'due',
      date: `15 Jan ${nextYear}`,
    });
  });

  it('shows when a done to-do was completed, not when it was due', () => {
    expect(todoDate(todo('done', { status: 'COMPLETED', dueAt: due, completedAt: completed }))).toEqual({
      kind: 'completed',
      date: '9 Jan',
    });
  });

  it('shows no date for a done to-do completed before the date was kept, nor for an open one without a due date', () => {
    expect(todoDate(todo('done', { status: 'COMPLETED', dueAt: due }))).toBeUndefined();
    expect(todoDate(todo('open'))).toBeUndefined();
  });
});

describe('newMeasureInput', () => {
  it('sends a to-do with what was filled in, the due date as the start of the day', () => {
    const input = newMeasureInput({
      title: ' Ring tillbaka ',
      description: '',
      dueDate: '2026-12-31',
      responsibleUser: 'abc',
    });

    expect(input).toEqual({
      type: 'INTERNAL',
      title: 'Ring tillbaka',
      dueAt: dayjs('2026-12-31').startOf('day').format(),
      responsibleUser: 'abc',
    });
  });

  it('starts a draft with the responsible handler given', () => {
    expect(emptyMeasureDraft('abc').responsibleUser).toBe('abc');
  });
});

describe('measureChanges', () => {
  const saved = todo('saved', {
    title: 'Ring',
    description: 'Om bygglovet',
    responsibleUser: 'abc',
    dueAt: dayjs('2026-12-31').format(),
  });

  it('sends only what changed', () => {
    expect(
      measureChanges(saved, { title: 'Ring', description: '', dueDate: '2026-12-31', responsibleUser: 'xyz' })
    ).toEqual({
      description: '',
      responsibleUser: 'xyz',
    });
  });

  it('sends nothing for a due date left empty, which cannot be removed', () => {
    expect(
      measureChanges(saved, { title: 'Ring', description: 'Om bygglovet', dueDate: '', responsibleUser: 'abc' })
    ).toEqual({});
  });
});

describe('withMeasure', () => {
  it('replaces the measure and takes on the version', () => {
    const errand = { id: 'errand', version: 3, measures: [todo('one'), todo('two')] };

    const after = withMeasure(errand, 4, todo('one', { status: 'COMPLETED' }));

    expect(after.version).toBe(4);
    expect(after.measures?.map(({ id, status }) => `${String(id)}:${String(status)}`)).toEqual([
      'two:ACTIVE',
      'one:COMPLETED',
    ]);
  });
});
