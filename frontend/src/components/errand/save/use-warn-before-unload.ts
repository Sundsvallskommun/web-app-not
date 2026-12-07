'use client';

import { useEffect } from 'react';

/**
 * While `active`, the browser asks before the page is reloaded, closed or left for another site. A save cannot be
 * trusted to finish as the page goes, so this covers changes autosave would otherwise send.
 */
export const useWarnBeforeUnload = (active: boolean) => {
  useEffect(() => {
    if (!active) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
    };
    window.addEventListener('beforeunload', warn);
    return () => {
      window.removeEventListener('beforeunload', warn);
    };
  }, [active]);
};
