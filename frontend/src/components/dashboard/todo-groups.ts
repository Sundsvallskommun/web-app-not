import { SupportTodo } from '@data-contracts/backend/data-contracts';
import dayjs, { Dayjs } from 'dayjs';

export const TODO_GROUPS = ['today', 'tomorrow', 'later'] as const;

export type TodoGroup = (typeof TODO_GROUPS)[number];

/** A to-do is overdue when it was due before today. */
export const isOverdue = (todo: SupportTodo, today: Dayjs = dayjs()): boolean =>
  !!todo.measure.dueAt && dayjs(todo.measure.dueAt).isBefore(today, 'day');

const groupOf = (todo: SupportTodo, today: Dayjs): TodoGroup => {
  if (!todo.measure.dueAt) return 'later';
  const due = dayjs(todo.measure.dueAt);
  if (!due.isAfter(today, 'day')) return 'today';
  return due.isSame(today.add(1, 'day'), 'day') ? 'tomorrow' : 'later';
};

/** The soonest due first, so overdue ones lead Idag, and those without a date last; then the oldest first. */
const byDue = (first: SupportTodo, second: SupportTodo): number =>
  (first.measure.dueAt ?? '￿').localeCompare(second.measure.dueAt ?? '￿') ||
  (first.measure.created ?? '').localeCompare(second.measure.created ?? '');

/** The to-dos by when they are due: Idag (overdue ones too), Imorgon and Senare (those without a date too). */
export const groupTodos = <Todo extends SupportTodo>(
  todos: Todo[],
  today: Dayjs = dayjs()
): Record<TodoGroup, Todo[]> => {
  const groups: Record<TodoGroup, Todo[]> = { today: [], tomorrow: [], later: [] };
  [...todos].sort(byDue).forEach((todo) => {
    groups[groupOf(todo, today)].push(todo);
  });
  return groups;
};
