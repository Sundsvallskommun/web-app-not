'use client';

import { SupportFacility } from '@data-contracts/backend/data-contracts';
import { getSupportFacilities } from '@services/supportmanagement/support-facility-service';
import { useEffect, useState } from 'react';

export type FacilitiesState =
  { status: 'loading' } | { status: 'failed' } | { status: 'loaded'; facilities: SupportFacility[] };

const initialState = (errandId?: string): FacilitiesState =>
  errandId ? { status: 'loading' } : { status: 'loaded', facilities: [] };

/** The errand's facilities, which have an endpoint of their own. A new errand, without id, has none. */
export const useFacilities = (errandId?: string): FacilitiesState => {
  const [state, setState] = useState<FacilitiesState>(() => initialState(errandId));

  useEffect(() => {
    setState(initialState(errandId));
    if (!errandId) return;

    let cancelled = false;
    getSupportFacilities(errandId)
      .then((facilities) => {
        if (!cancelled) setState({ status: 'loaded', facilities });
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch the facilities of the errand.', error);
        if (!cancelled) setState({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [errandId]);

  return state;
};
