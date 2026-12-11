'use client';

import { useErrandStore } from '@stores/index';
import { useEffect } from 'react';

import ErrandView from './errand-view.component';

/** The errand view with no errand: a new one, stored once the handler registers it. */
const NewErrand = () => {
  const heldErrand = useErrandStore((store) => store.errand);
  const setErrand = useErrandStore((store) => store.setErrand);

  useEffect(() => {
    setErrand(undefined);
  }, [setErrand]);

  // Shown once no errand opened before is held, so none of its stakeholders, places or files show on the new one.
  if (heldErrand) return null;
  return <ErrandView />;
};

export default NewErrand;
