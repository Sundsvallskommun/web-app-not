import {
  EnrichedSupportErrand,
  NewSupportMeasureInput,
  NewSupportMeasureInputTypeEnum,
  SupportMeasure,
  UpdateSupportMeasureInput,
  UpdateSupportMeasureInputStatusEnum,
} from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';

/** The errand's measures: the handlers' to-dos and the actions for the customer. Also their translation key. */
export type MeasureKind = 'todos' | 'customer_actions';

const MEASURE_TYPE: Record<MeasureKind, NewSupportMeasureInputTypeEnum> = {
  todos: NewSupportMeasureInputTypeEnum.INTERNAL,
  customer_actions: NewSupportMeasureInputTypeEnum.EXTERNAL,
};

const DATE_FORMAT = 'YYYY-MM-DD';

/** A measure as the handler fills it in. An empty string is a value left out. */
export interface MeasureDraft {
  title: string;
  description: string;
  /** YYYY-MM-DD. */
  dueDate: string;
  /** AD username. */
  responsibleUser: string;
}

/** A measure that SupportManagement has stored, so it can be changed. */
export type StoredMeasure = SupportMeasure & { id: string };

export const isDone = (measure: SupportMeasure): boolean =>
  measure.status === UpdateSupportMeasureInputStatusEnum.COMPLETED;

const dueOrder = (todo: SupportMeasure): string => todo.dueAt ?? '￿';

const createdOrder = (first: SupportMeasure, second: SupportMeasure): number =>
  (first.created ?? '').localeCompare(second.created ?? '');

const measuresOf = (errand: EnrichedSupportErrand | undefined, kind: MeasureKind): StoredMeasure[] =>
  (errand?.measures ?? []).filter(
    (measure): measure is StoredMeasure => measure.type === MEASURE_TYPE[kind] && !!measure.id
  );

/** The errand's to-dos: the ones left first, the soonest due first and those without a date last, then the done. */
export const todosOf = (errand: EnrichedSupportErrand | undefined): StoredMeasure[] =>
  measuresOf(errand, 'todos').sort(
    (first, second) =>
      Number(isDone(first)) - Number(isDone(second)) ||
      dueOrder(first).localeCompare(dueOrder(second)) ||
      createdOrder(first, second)
  );

/** The errand's actions for the customer, the oldest first. */
export const customerActionsOf = (errand: EnrichedSupportErrand | undefined): StoredMeasure[] =>
  measuresOf(errand, 'customer_actions').sort(createdOrder);

/** The files of the errand's measures, which are errand attachments too, so the attachments follow when they change. */
export const measureFilesOf = (errand?: EnrichedSupportErrand): string =>
  (errand?.measures ?? [])
    .flatMap(({ attachments }) => (attachments ?? []).flatMap(({ id }) => (id ? [id] : [])))
    .sort((first, second) => first.localeCompare(second))
    .join();

/** "15 jan", with the year when it is not this year. */
export const formatMeasureDate = (dateTime: string): string => {
  const date = dayjs(dateTime);
  return date.format(date.year() === dayjs().year() ? 'D MMM' : 'D MMM YYYY');
};

/**
 * The date to show: when an open to-do is due, or when a done one was completed. `completedAt` is kept when a to-do
 * is opened again, so it only counts while the to-do is done.
 */
export const todoDate = (todo: StoredMeasure): { kind: 'due' | 'completed'; date: string } | undefined => {
  const dateTime = isDone(todo) ? todo.completedAt : todo.dueAt;
  if (!dateTime) return undefined;
  return { kind: isDone(todo) ? 'completed' : 'due', date: formatMeasureDate(dateTime) };
};

/** The start of the day in the handler's time zone, as SupportManagement wants a date-time. */
const toDueAt = (dueDate: string): string => dayjs(dueDate).startOf('day').format();

export const emptyMeasureDraft = (responsibleUser = ''): MeasureDraft => ({
  title: '',
  description: '',
  dueDate: '',
  responsibleUser,
});

export const toMeasureDraft = (measure: SupportMeasure): MeasureDraft => ({
  title: measure.title ?? '',
  description: measure.description ?? '',
  dueDate: measure.dueAt ? dayjs(measure.dueAt).format(DATE_FORMAT) : '',
  responsibleUser: measure.responsibleUser ?? '',
});

export const newMeasureInput = (draft: MeasureDraft, kind: MeasureKind = 'todos'): NewSupportMeasureInput => ({
  type: MEASURE_TYPE[kind],
  title: draft.title.trim(),
  ...(draft.description.trim() && { description: draft.description.trim() }),
  ...(draft.dueDate && { dueAt: toDueAt(draft.dueDate) }),
  ...(draft.responsibleUser && { responsibleUser: draft.responsibleUser }),
});

/**
 * What changed between the measure and the draft, to send as an update. A due date left out is not sent: SupportManagement
 * cannot remove one, so the form does not let the handler try.
 */
export const measureChanges = (measure: SupportMeasure, draft: MeasureDraft): UpdateSupportMeasureInput => {
  const saved = toMeasureDraft(measure);
  return {
    ...(draft.title.trim() !== saved.title && { title: draft.title.trim() }),
    ...(draft.description.trim() !== saved.description && { description: draft.description.trim() }),
    ...(draft.dueDate && draft.dueDate !== saved.dueDate && { dueAt: toDueAt(draft.dueDate) }),
    ...(draft.responsibleUser !== saved.responsibleUser && { responsibleUser: draft.responsibleUser }),
  };
};

/** The errand after a write to its measures: its new version, and its measures with `measure` put in or replaced. */
export const withMeasure = (
  errand: EnrichedSupportErrand,
  version: number,
  measure: SupportMeasure
): EnrichedSupportErrand => {
  const others = (errand.measures ?? []).filter(({ id }) => id !== measure.id);
  return { ...errand, version, measures: [...others, measure] };
};
