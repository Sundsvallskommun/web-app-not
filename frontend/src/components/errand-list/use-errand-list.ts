'use client';

import { SupportErrandPage } from '@data-contracts/backend/data-contracts';
import { getSupportErrands } from '@services/supportmanagement/errand-list-service';
import { useEffect, useState } from 'react';

import { ErrandListParams, parseErrandListParams, toErrandListQuery } from './errand-list-params';

interface ErrandListState {
  status: 'loading' | 'loaded' | 'failed';
  /** The last fetched page, kept while the next one is loading. */
  result?: SupportErrandPage;
}

/** Fetches a page of errands. `statuses` must be a stable reference. */
export const useErrandList = (
  statuses: string[] | undefined,
  search: string,
  params: ErrandListParams
): ErrandListState => {
  const [state, setState] = useState<ErrandListState>({ status: 'loading' });

  // As text, so equal params don't fetch again.
  const listQuery = toErrandListQuery(params);

  useEffect(() => {
    const { page, size, sortKey, direction, filters } = parseErrandListParams(new URLSearchParams(listQuery));
    let cancelled = false;
    setState((previous) => ({ ...previous, status: 'loading' }));
    getSupportErrands({
      filters: { ...filters, status: statuses ?? filters.status },
      query: search || undefined,
      page: page - 1,
      size,
      sort: `${sortKey},${direction}`,
    })
      .then((result) => {
        if (!cancelled) setState({ status: 'loaded', result });
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch errands.', error);
        if (!cancelled) setState({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [statuses, search, listQuery]);

  return state;
};
