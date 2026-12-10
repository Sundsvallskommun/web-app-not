'use client';

import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { getSupportPlaces } from '@services/supportmanagement/support-place-service';
import { useEffect, useState } from 'react';

export type PlacesState = { status: 'loading' } | { status: 'failed' } | { status: 'loaded'; places: SupportPlace[] };

const initialState = (errandId?: string): PlacesState =>
  errandId ? { status: 'loading' } : { status: 'loaded', places: [] };

/** The errand's places, which have an endpoint of their own. A new errand, without id, has none. */
export const usePlaces = (errandId?: string): PlacesState => {
  const [state, setState] = useState<PlacesState>(() => initialState(errandId));

  useEffect(() => {
    setState(initialState(errandId));
    if (!errandId) return;

    let cancelled = false;
    getSupportPlaces(errandId)
      .then((places) => {
        if (!cancelled) setState({ status: 'loaded', places });
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch the places of the errand.', error);
        if (!cancelled) setState({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [errandId]);

  return state;
};
