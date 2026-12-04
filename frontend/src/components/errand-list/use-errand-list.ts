'use client';

import { SupportErrandPage } from '@data-contracts/backend/data-contracts';
import { getSupportErrands } from '@services/supportmanagement/errand-list-service';
import { useEffect, useState } from 'react';

import { ErrandListParams } from './errand-list-params';

interface ErrandListState {
  status: 'loading' | 'loaded' | 'failed';
  /** The last fetched page, kept while the next one is loading. */
  result?: SupportErrandPage;
}

/** Fetches a page of errands. `statuses` must be a stable reference. */
export const useErrandList = (
  statuses: string[] | undefined,
  { page, size, sortKey, direction }: ErrandListParams
): ErrandListState => {
  const [state, setState] = useState<ErrandListState>({ status: 'loading' });

  useEffect(() => {
    let cancelled = false;
    setState((previous) => ({ ...previous, status: 'loading' }));
    getSupportErrands({ status: statuses, page: page - 1, size, sort: `${sortKey},${direction}` })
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
  }, [statuses, page, size, sortKey, direction]);

  return state;
};
