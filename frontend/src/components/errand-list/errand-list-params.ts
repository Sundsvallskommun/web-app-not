import { ErrandFilters, parseErrandFilters, toFilterParams } from './errand-filters';
import { ErrandListView, parseErrandListView } from './errand-list-views';

export const PAGE_SIZES = [12, 30, 50, 100];
const DEFAULT_PAGE_SIZE = 12;

const SORT_KEYS = ['status', 'errandNumber', 'created', 'touched', 'priority', 'channel', 'assignedUserId'] as const;

export type ErrandSortKey = (typeof SORT_KEYS)[number];
export type SortDirection = 'asc' | 'desc';

export interface ErrandListParams {
  view: ErrandListView;
  /** One-based, as shown in the URL and the paging. */
  page: number;
  size: number;
  sortKey: ErrandSortKey;
  direction: SortDirection;
  filters: ErrandFilters;
}

/** A link to the view, with the filters and sorting of the latest list but from its first page. */
export const errandListHref = (latestQuery: string, view: ErrandListView): string =>
  `/arenden?${toErrandListQuery({ ...parseErrandListParams(new URLSearchParams(latestQuery)), view, page: 1 })}`;

/** Reads the list's state from the URL; anything missing or invalid gets its default. */
export const parseErrandListParams = (searchParams: Pick<URLSearchParams, 'get'>): ErrandListParams => {
  const page = Number(searchParams.get('page'));
  const size = Number(searchParams.get('size'));
  const [key, direction] = (searchParams.get('sort') ?? '').split(',');
  const sortKey = SORT_KEYS.find((candidate) => candidate === key);
  return {
    view: parseErrandListView(searchParams.get('vy')),
    page: Number.isSafeInteger(page) && page > 0 ? page : 1,
    size: PAGE_SIZES.includes(size) ? size : DEFAULT_PAGE_SIZE,
    sortKey: sortKey ?? 'touched',
    direction: sortKey && direction === 'asc' ? 'asc' : 'desc',
    filters: parseErrandFilters(searchParams),
  };
};

export const toErrandListQuery = ({ view, page, size, sortKey, direction, filters }: ErrandListParams): string =>
  new URLSearchParams({
    ...(view !== 'alla' && { vy: view }),
    page: String(page),
    size: String(size),
    sort: `${sortKey},${direction}`,
    ...toFilterParams(filters),
  }).toString();
