import { NEW_STATUSES, ONGOING_STATUSES, SUSPENDED_STATUSES } from '../../config/supportmanagement';
import { ErrandFilters, ListFilterKey } from './errand-filters';

const ERRAND_LIST_VIEWS = ['alla', 'mina', 'nya', 'oppna', 'parkerade'] as const;

/** The lists in the side nav, all shown on /arenden. */
export type ErrandListView = (typeof ERRAND_LIST_VIEWS)[number];

interface ViewSetup {
  /** In `layout:side_nav`. */
  labelKey: string;
  /** The filter the view sets itself, so the user can't. */
  fixedFilter?: ListFilterKey;
  statuses?: string[];
}

const VIEWS: Record<ErrandListView, ViewSetup> = {
  alla: { labelKey: 'all_errands' },
  mina: { labelKey: 'my_errands', fixedFilter: 'assignee' },
  nya: { labelKey: 'new_errands', fixedFilter: 'status', statuses: NEW_STATUSES },
  oppna: { labelKey: 'ongoing_errands', fixedFilter: 'status', statuses: ONGOING_STATUSES },
  parkerade: { labelKey: 'suspended_errands', fixedFilter: 'status', statuses: SUSPENDED_STATUSES },
};

export const parseErrandListView = (value: string | null): ErrandListView =>
  ERRAND_LIST_VIEWS.find((view) => view === value) ?? 'alla';

export const viewLabelKey = (view: ErrandListView): string => `layout:side_nav.${VIEWS[view].labelKey}`;

export const fixedFilterOf = (view: ErrandListView): ListFilterKey | undefined => VIEWS[view].fixedFilter;

/** The filters the view lists by: the user's, with the view's own in place of its fixed filter. */
export const viewFilters = (view: ErrandListView, filters: ErrandFilters, username: string): ErrandFilters => {
  const { fixedFilter, statuses } = VIEWS[view];
  if (fixedFilter === 'status') return { ...filters, status: statuses ?? [] };
  if (fixedFilter === 'assignee') return { ...filters, assignee: [username] };
  return filters;
};
