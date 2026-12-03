import { SupportErrandPriorityEnum } from '@data-contracts/backend/data-contracts';
import dayjs from 'dayjs';

export const LIST_FILTER_KEYS = ['status', 'type', 'priority', 'channel', 'assignee'] as const;

export type ListFilterKey = (typeof LIST_FILTER_KEYS)[number];

export interface ErrandFilters extends Record<ListFilterKey, string[]> {
  /** First and last day of registration, YYYY-MM-DD; empty for no limit. */
  from: string;
  to: string;
}

export const NO_FILTERS: ErrandFilters = {
  status: [],
  type: [],
  priority: [],
  channel: [],
  assignee: [],
  from: '',
  to: '',
};

/** What the backend accepts; anything else would make it refuse the whole request. */
const CODE = /^[\w.-]+$/;
const PATTERNS: Record<ListFilterKey, RegExp> = {
  status: CODE,
  type: /^[\w./-]+$/,
  priority: new RegExp(`^(${Object.values(SupportErrandPriorityEnum).join('|')})$`),
  channel: CODE,
  assignee: CODE,
};
const DATE = /^\d{4}-\d{2}-\d{2}$/;

const readDate = (value: string | null): string =>
  value && DATE.test(value) && dayjs(value).format('YYYY-MM-DD') === value ? value : '';

/** Reads the filters from the URL, leaving out anything invalid. */
export const parseErrandFilters = (searchParams: Pick<URLSearchParams, 'get'>): ErrandFilters => {
  const readList = (key: ListFilterKey): string[] => [
    ...new Set((searchParams.get(key) ?? '').split(',').filter((value) => PATTERNS[key].test(value))),
  ];
  return {
    status: readList('status'),
    type: readList('type'),
    priority: readList('priority'),
    channel: readList('channel'),
    assignee: readList('assignee'),
    from: readDate(searchParams.get('from')),
    to: readDate(searchParams.get('to')),
  };
};

/** The filters in use, as URL parameters. */
export const toFilterParams = ({ from, to, ...lists }: ErrandFilters): Record<string, string> =>
  Object.fromEntries(
    [...LIST_FILTER_KEYS.map((key) => [key, lists[key].join(',')] as const), ['from', from], ['to', to]].filter(
      ([, value]) => value !== ''
    )
  ) as Record<string, string>;

export const hasFilters = (filters: ErrandFilters): boolean => Object.keys(toFilterParams(filters)).length > 0;
