import { SupportTodo } from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';
import { describe, expect, it } from 'vitest';

import { groupTodos, isOverdue } from './todo-groups';

// Local times, as the app saves and reads due dates in the handler's time zone; CI runs in UTC.
const today = dayjs('2026-12-22T09:00:00');
const day = (date: string) => dayjs(date).startOf('day').format();

const todo = (title: string, dueAt?: string, created = '2026-12-01T10:00:00'): SupportTodo => ({
  measure: { id: title, title, created, ...(dueAt && { dueAt }) },
  errandId: 'errand',
  errandVersion: 1,
});

const titles = (todos: SupportTodo[]) => todos.map(({ measure }) => measure.title);

describe('groupTodos', () => {
  it('puts what is due today and what is overdue in Idag, the oldest due first', () => {
    const groups = groupTodos([todo('Idag', day('2026-12-22')), todo('Försenad', day('2026-12-20'))], today);

    expect(titles(groups.today)).toEqual(['Försenad', 'Idag']);
  });

  it('puts what is due tomorrow in Imorgon', () => {
    expect(titles(groupTodos([todo('Imorgon', day('2026-12-23'))], today).tomorrow)).toEqual(['Imorgon']);
  });

  it('puts what is due later in Senare, and those without a date last, the oldest first', () => {
    const groups = groupTodos(
      [
        todo('Utan datum, ny', undefined, '2026-12-10T10:00:00'),
        todo('Utan datum, gammal', undefined, '2026-12-02T10:00:00'),
        todo('Nästa vecka', day('2026-12-29')),
      ],
      today
    );

    expect(titles(groups.later)).toEqual(['Nästa vecka', 'Utan datum, gammal', 'Utan datum, ny']);
    expect(groups.today).toEqual([]);
    expect(groups.tomorrow).toEqual([]);
  });
});

describe('isOverdue', () => {
  it('is overdue only when due before today', () => {
    expect(isOverdue(todo('Igår', day('2026-12-21')), today)).toBe(true);
    expect(isOverdue(todo('Idag', day('2026-12-22')), today)).toBe(false);
    expect(isOverdue(todo('Utan datum'), today)).toBe(false);
  });
});
