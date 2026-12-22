import { SupportMeasureStatus, SupportMeasureType } from '@/config/support-measures';
import { CLOSED_ERRAND_STATUSES, supportErrandsPath } from '@/config/supportmanagement';
import { Errand, Measure, PageErrand } from '@/data-contracts/supportmanagement/data-contracts';
import { User } from '@/interfaces/users.interface';
import { SupportTodo } from '@/responses/supportmanagement/support-todo.response';
import ApiService from '@/services/api.service';
import { logger } from '@/utils/logger';

const PAGE_SIZE = 100;
/** Errands read at most: past that the rest are left out and logged. */
const MAX_PAGES = 10;

/** An AD account, safe to put in a filter literal. */
const USERNAME = /^[\w.-]+$/;

const DONE_STATUSES: readonly string[] = [SupportMeasureStatus.COMPLETED, SupportMeasureStatus.CANCELLED];

const isMyOpenTodo =
  (username: string) =>
  (measure: Measure): measure is Measure & { id: string } =>
    !!measure.id &&
    measure.type === SupportMeasureType.INTERNAL &&
    measure.responsibleUser === username &&
    !DONE_STATUSES.includes(measure.status ?? '');

/** Open errands with an open to-do the user is responsible for. */
const myTodosFilter = (username: string): string => {
  const todoConditions = [
    `measures.type:'${SupportMeasureType.INTERNAL}'`,
    `measures.responsibleUser:'${username}'`,
    ...DONE_STATUSES.map(status => `measures.status!'${status}'`),
  ];
  const openErrandConditions = [...CLOSED_ERRAND_STATUSES].map(status => `status!'${status}'`);
  return [`exists(${todoConditions.join(' and ')})`, ...openErrandConditions].join(' and ');
};

const todosOf = (errand: Errand, username: string): SupportTodo[] => {
  if (!errand.id || errand.version === undefined) return [];
  const { id, errandNumber, title, version } = errand;
  return (errand.measures ?? []).filter(isMyOpenTodo(username)).map(measure => ({
    measure,
    errandId: id,
    ...(errandNumber && { errandNumber }),
    ...(title && { errandTitle: title }),
    errandVersion: version,
  }));
};

/**
 * The to-dos the user is responsible for that are not done, on any open errand of the namespace, whoever handles it.
 * SupportManagement finds the errands by their to-dos; the to-dos are picked out of each again, as an errand has others.
 */
export const listMyTodos = async (apiService: ApiService, user: User): Promise<SupportTodo[]> => {
  const { username } = user;
  if (!USERNAME.test(username)) {
    logger.warn('The username cannot be searched for, so no to-dos are listed');
    return [];
  }
  const filter = myTodosFilter(username);
  const errands: Errand[] = [];
  for (let page = 0; page < MAX_PAGES; page++) {
    const { data } = await apiService.get<PageErrand>({ url: supportErrandsPath(), params: { filter, page, size: PAGE_SIZE }, sentBy: user });
    errands.push(...(data.content ?? []));
    if (data.last !== false) return errands.flatMap(errand => todosOf(errand, username));
  }
  logger.warn(`More than ${String(MAX_PAGES * PAGE_SIZE)} errands have to-dos for one user; the rest are not listed`);
  return errands.flatMap(errand => todosOf(errand, username));
};
