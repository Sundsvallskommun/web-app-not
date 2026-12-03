'use client';

import { getAdmins } from '@services/user-service/admin-service';
import { useUserStore } from '@stores/index';
import { useEffect, useState } from 'react';

const NO_NAMES: ReadonlyMap<string, string> = new Map();

/** The handlers' display names by username: undefined while they are fetched, and empty if they can't be. */
export const useAdminNames = (): ReadonlyMap<string, string> | undefined => {
  const canReadAdmins = useUserStore((state) => state.user.permissions.canEditSupportManagement);
  const [names, setNames] = useState<ReadonlyMap<string, string>>();

  useEffect(() => {
    if (!canReadAdmins) return;

    let cancelled = false;
    getAdmins()
      .then((admins) => {
        if (cancelled) return;
        setNames(
          new Map(admins.flatMap(({ name, displayName }) => (name && displayName ? [[name, displayName]] : [])))
        );
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch admins.', error);
        if (!cancelled) setNames(NO_NAMES);
      });
    return () => {
      cancelled = true;
    };
  }, [canReadAdmins]);

  return canReadAdmins ? names : NO_NAMES;
};
