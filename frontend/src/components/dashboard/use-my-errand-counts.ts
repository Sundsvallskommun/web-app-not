'use client';

import { getSupportErrandCount } from '@services/supportmanagement/errand-count-service';
import { useEffect, useState } from 'react';

import { MY_ERRAND_TAB_STATUSES, MY_ERRAND_TABS, MyErrandTab } from './my-errands-params';

/** A missing tab is still loading or couldn't be counted. */
type MyErrandCounts = Partial<Record<MyErrandTab, number>>;

/** How many of my errands each tab holds; nothing until the user is known. */
export const useMyErrandCounts = (username: string): MyErrandCounts => {
  const [counts, setCounts] = useState<MyErrandCounts>({});

  useEffect(() => {
    if (!username) return;
    let cancelled = false;
    for (const tab of MY_ERRAND_TABS) {
      getSupportErrandCount({ status: MY_ERRAND_TAB_STATUSES[tab], assignedTo: [username] })
        .then((count) => {
          if (!cancelled) setCounts((previous) => ({ ...previous, [tab]: count }));
        })
        .catch((error: unknown) => {
          console.error('Failed to count my errands.', error);
        });
    }
    return () => {
      cancelled = true;
    };
  }, [username]);

  return counts;
};
