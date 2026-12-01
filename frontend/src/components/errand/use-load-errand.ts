'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { useErrandStore } from '@stores/index';
import axios from 'axios';
import { useEffect, useState } from 'react';

type ErrandLoadState = { status: 'loading' } | { status: 'loaded' } | { status: 'failed'; httpStatus?: number };

/**
 * Fetches an errand into the errand store whenever the identifier changes.
 * `fetchErrand` must be a stable reference (a module-level service function).
 */
export const useLoadErrand = (
  identifier: string,
  fetchErrand: (identifier: string) => Promise<EnrichedSupportErrand>
): ErrandLoadState => {
  const [state, setState] = useState<ErrandLoadState>({ status: 'loading' });
  const setErrand = useErrandStore((store) => store.setErrand);

  useEffect(() => {
    let cancelled = false;
    setState({ status: 'loading' });
    setErrand(undefined);
    fetchErrand(identifier)
      .then((loadedErrand) => {
        if (cancelled) return;
        setErrand(loadedErrand);
        setState({ status: 'loaded' });
      })
      .catch((error: unknown) => {
        if (!cancelled)
          setState({ status: 'failed', httpStatus: axios.isAxiosError(error) ? error.response?.status : undefined });
      });
    return () => {
      cancelled = true;
    };
  }, [identifier, fetchErrand, setErrand]);

  return state;
};
