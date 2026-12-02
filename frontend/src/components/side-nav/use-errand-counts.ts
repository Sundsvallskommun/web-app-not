'use client';

import {
  ERRAND_COUNT_KEYS,
  ErrandCountFilter,
  ErrandCountKey,
  ErrandCounts,
  getSupportErrandCount,
} from '@services/supportmanagement/errand-count-service';
import {
  ACTIVE_STATUSES,
  CLOSED_STATUSES,
  NEW_STATUSES,
  ONGOING_STATUSES,
  SUSPENDED_STATUSES,
} from '@services/supportmanagement/errand-status-groups';
import { useUiStore, useUserStore } from '@stores/index';
import { useEffect } from 'react';

const POLL_INTERVAL_MS = 60_000;

const countFilters = (username: string): Record<ErrandCountKey, ErrandCountFilter> => ({
  // Closed errands included until it's decided whether Mina should leave them out.
  mine: { assignee: username },
  all: { status: ACTIVE_STATUSES },
  new: { status: NEW_STATUSES },
  ongoing: { status: ONGOING_STATUSES },
  suspended: { status: SUSPENDED_STATUSES },
  closed: { status: CLOSED_STATUSES },
});

const countOrNull = (filter: ErrandCountFilter): Promise<number | null> =>
  getSupportErrandCount(filter).catch((error: unknown) => {
    console.error('Failed to count errands.', error);
    return null;
  });

const fetchCounts = async (username: string): Promise<ErrandCounts> => {
  const filters = countFilters(username);
  const results = await Promise.all(
    ERRAND_COUNT_KEYS.map(async (key) => ({ key, count: await countOrNull(filters[key]) }))
  );
  return results.reduce<ErrandCounts>((counts, { key, count }) => ({ ...counts, [key]: count }), {});
};

/**
 * Errand counts for the side nav, polled every minute while the tab is visible. Kept in the UI store,
 * so they survive page changes.
 */
export const useErrandCounts = (): ErrandCounts => {
  const username = useUserStore((state) => state.user.username);
  const canReadErrands = useUserStore((state) => state.user.permissions.canEditSupportManagement);
  const counts = useUiStore((state) => state.errandCounts);
  const setErrandCounts = useUiStore((state) => state.setErrandCounts);

  useEffect(() => {
    if (!username || !canReadErrands) return;

    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;

    const refresh = () => {
      void fetchCounts(username).then((next) => {
        if (!cancelled) setErrandCounts(next);
      });
    };
    const start = () => {
      timer ??= setInterval(refresh, POLL_INTERVAL_MS);
    };
    const stop = () => {
      clearInterval(timer);
      timer = undefined;
    };
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        refresh();
        start();
      } else {
        stop();
      }
    };

    refresh();
    if (document.visibilityState === 'visible') start();
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      cancelled = true;
      stop();
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [username, canReadErrands, setErrandCounts]);

  return counts;
};
