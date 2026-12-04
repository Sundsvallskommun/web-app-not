'use client';

import { getAdmins } from '@services/user-service/admin-service';
import { useUserStore } from '@stores/index';
import { useEffect, useState } from 'react';

/** A handler: their AD username and the name to show for them. */
export interface Admin {
  username: string;
  displayName: string;
}

const NO_ADMINS: readonly Admin[] = [];

const byDisplayName = (first: Admin, second: Admin) => first.displayName.localeCompare(second.displayName, 'sv');

/** The handlers, sorted by name: undefined while they are fetched, and empty if they can't be. */
export const useAdmins = (): readonly Admin[] | undefined => {
  const canReadAdmins = useUserStore((state) => state.user.permissions.canEditSupportManagement);
  const [admins, setAdmins] = useState<readonly Admin[]>();

  useEffect(() => {
    if (!canReadAdmins) return;

    let cancelled = false;
    getAdmins()
      .then((adUsers) => {
        if (cancelled) return;
        setAdmins(
          adUsers
            .flatMap(({ name, displayName }) => (name && displayName ? [{ username: name, displayName }] : []))
            .sort(byDisplayName)
        );
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch admins.', error);
        if (!cancelled) setAdmins(NO_ADMINS);
      });
    return () => {
      cancelled = true;
    };
  }, [canReadAdmins]);

  return canReadAdmins ? admins : NO_ADMINS;
};
