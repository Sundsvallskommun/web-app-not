'use client';

import { useMemo } from 'react';

import { useAdmins } from './use-admins';

/** The handlers' display names by username: undefined while they are fetched, and empty if they can't be. */
export const useAdminNames = (): ReadonlyMap<string, string> | undefined => {
  const admins = useAdmins();
  return useMemo(
    () => (admins ? new Map(admins.map(({ username, displayName }) => [username, displayName])) : undefined),
    [admins]
  );
};
