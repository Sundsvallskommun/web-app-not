import { NO_FILTERS } from '@components/errand-list/errand-filters';
import { ErrandListParams, parseErrandListParams, toErrandListQuery } from '@components/errand-list/errand-list-params';

import { CLOSED_STATUSES, OPEN_STATUSES, SUSPENDED_STATUSES } from '../../config/supportmanagement';

export const MY_ERRAND_TABS = ['open', 'suspended', 'closed'] as const;

export type MyErrandTab = (typeof MY_ERRAND_TABS)[number];

export const MY_ERRAND_TAB_STATUSES: Record<MyErrandTab, string[]> = {
  open: OPEN_STATUSES,
  suspended: SUSPENDED_STATUSES,
  closed: CLOSED_STATUSES,
};

/** The tab in the URL, in Swedish as the list's views are. */
const TAB_PARAMS: Record<MyErrandTab, string> = { open: 'oppna', suspended: 'parkerade', closed: 'avslutade' };

export interface MyErrandsParams extends Pick<ErrandListParams, 'page' | 'size' | 'sortKey' | 'direction'> {
  tab: MyErrandTab;
}

/** Reads the card's state from the URL; anything missing or invalid gets its default, as in the errand list. */
export const parseMyErrandsParams = (searchParams: Pick<URLSearchParams, 'get'>): MyErrandsParams => {
  const { page, size, sortKey, direction } = parseErrandListParams(searchParams);
  const tab = MY_ERRAND_TABS.find((candidate) => TAB_PARAMS[candidate] === searchParams.get('flik')) ?? 'open';
  return { tab, page, size, sortKey, direction };
};

export const toMyErrandsQuery = ({ tab, ...params }: MyErrandsParams): string => {
  const query = new URLSearchParams(toErrandListQuery({ ...params, view: 'alla', filters: NO_FILTERS }));
  if (tab !== 'open') query.set('flik', TAB_PARAMS[tab]);
  return query.toString();
};

/** The errand list's request for the tab: my errands in its statuses. */
export const myErrandsListParams = ({ tab, ...params }: MyErrandsParams, username: string): ErrandListParams => ({
  ...params,
  view: 'alla',
  filters: { ...NO_FILTERS, status: MY_ERRAND_TAB_STATUSES[tab], assignee: [username] },
});
