import {
  EnrichedSupportErrand,
  NewSupportMeasureInput,
  NewSupportMeasureInputTypeEnum,
  SupportMeasure,
  UpdateSupportMeasureInput,
  UpdateSupportMeasureInputStatusEnum,
} from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';

/** A to-do is a measure of this type; the errand's other measures are actions for the customer. */
const TODO_TYPE = NewSupportMeasureInputTypeEnum.INTERNAL;

const DATE_FORMAT = 'YYYY-MM-DD';

/** A to-do as the handler fills it in. An empty string is a value left out. */
export interface TodoDraft {
  title: string;
  description: string;
  /** YYYY-MM-DD. */
  dueDate: string;
  /** AD username. */
  responsibleUser: string;
}

/** A measure that SupportManagement has stored, so it can be changed. */
export type StoredTodo = SupportMeasure & { id: string };

export const isDone = (todo: SupportMeasure): boolean => todo.status === UpdateSupportMeasureInputStatusEnum.COMPLETED;

const dueOrder = (todo: SupportMeasure): string => todo.dueAt ?? '￿';

/** The errand's to-dos: the ones left first, the soonest due first and those without a date last, then the done. */
export const todosOf = (errand: EnrichedSupportErrand | undefined): StoredTodo[] =>
  (errand?.measures ?? [])
    .filter((measure): measure is StoredTodo => measure.type === TODO_TYPE && !!measure.id)
    .sort(
      (first, second) =>
        Number(isDone(first)) - Number(isDone(second)) ||
        dueOrder(first).localeCompare(dueOrder(second)) ||
        (first.created ?? '').localeCompare(second.created ?? '')
    );

/** "15 jan", with the year when it is not this year. */
const formatTodoDate = (dateTime: string): string => {
  const date = dayjs(dateTime);
  return date.format(date.year() === dayjs().year() ? 'D MMM' : 'D MMM YYYY');
};

/**
 * The date to show: when an open to-do is due, or when a done one was completed. `completedAt` is kept when a to-do
 * is opened again, so it only counts while the to-do is done.
 */
export const todoDate = (todo: StoredTodo): { kind: 'due' | 'completed'; date: string } | undefined => {
  const dateTime = isDone(todo) ? todo.completedAt : todo.dueAt;
  if (!dateTime) return undefined;
  return { kind: isDone(todo) ? 'completed' : 'due', date: formatTodoDate(dateTime) };
};

/** The start of the day in the handler's time zone, as SupportManagement wants a date-time. */
const toDueAt = (dueDate: string): string => dayjs(dueDate).startOf('day').format();

export const emptyTodoDraft = (responsibleUser = ''): TodoDraft => ({
  title: '',
  description: '',
  dueDate: '',
  responsibleUser,
});

export const toTodoDraft = (todo: SupportMeasure): TodoDraft => ({
  title: todo.title ?? '',
  description: todo.description ?? '',
  dueDate: todo.dueAt ? dayjs(todo.dueAt).format(DATE_FORMAT) : '',
  responsibleUser: todo.responsibleUser ?? '',
});

export const newTodoInput = (draft: TodoDraft): NewSupportMeasureInput => ({
  type: TODO_TYPE,
  title: draft.title.trim(),
  ...(draft.description.trim() && { description: draft.description.trim() }),
  ...(draft.dueDate && { dueAt: toDueAt(draft.dueDate) }),
  ...(draft.responsibleUser && { responsibleUser: draft.responsibleUser }),
});

/**
 * What changed between the to-do and the draft, to send as an update. A due date left out is not sent: SupportManagement
 * cannot remove one, so the form does not let the handler try.
 */
export const todoChanges = (todo: SupportMeasure, draft: TodoDraft): UpdateSupportMeasureInput => {
  const saved = toTodoDraft(todo);
  return {
    ...(draft.title.trim() !== saved.title && { title: draft.title.trim() }),
    ...(draft.description.trim() !== saved.description && { description: draft.description.trim() }),
    ...(draft.dueDate && draft.dueDate !== saved.dueDate && { dueAt: toDueAt(draft.dueDate) }),
    ...(draft.responsibleUser !== saved.responsibleUser && { responsibleUser: draft.responsibleUser }),
  };
};

/** The errand after a write to its to-dos: its new version, and its measures with `measure` put in or replaced. */
export const withMeasure = (
  errand: EnrichedSupportErrand,
  version: number,
  measure: SupportMeasure
): EnrichedSupportErrand => {
  const others = (errand.measures ?? []).filter(({ id }) => id !== measure.id);
  return { ...errand, version, measures: [...others, measure] };
};
