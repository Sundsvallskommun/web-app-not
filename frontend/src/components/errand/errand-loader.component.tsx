'use client';

import { getSupportErrandByNumber } from '@services/supportmanagement/support-errand-service';
import { Spinner } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import ErrandLoadFailure from './errand-load-failure.component';
import ErrandView from './errand-view.component';
import StaleErrandModal from './stale-errand-modal.component';
import { useLoadErrand } from './use-load-errand';

/** Fetches an existing errand by its number and shows it in the errand view, asking for a reload once it is stale. */
const ErrandLoader = ({ errandNumber }: { errandNumber: string }) => {
  const { t } = useTranslation();
  const state = useLoadErrand(errandNumber, getSupportErrandByNumber);
  const errand = useErrandStore((store) => store.errand);
  const [reloads, setReloads] = useState(0);
  const stale = useErrandStore((store) => store.stale);

  if (state.status === 'loading')
    return (
      <div className="p-24 flex justify-center">
        <Spinner size={8} aria-label={t('supporterrand:loading')} />
      </div>
    );
  if (state.status === 'failed')
    return (
      <div className="p-24">
        <ErrandLoadFailure identifier={errandNumber} httpStatus={state.httpStatus} />
      </div>
    );
  if (!errand) return null;
  return (
    <>
      {/* Remounted on a reload, to drop unsaved edits that would hide what someone else changed. */}
      <ErrandView key={reloads} errand={errand} />
      {stale && errand.id ?
        <StaleErrandModal
          errandId={errand.id}
          onReloaded={() => {
            setReloads((count) => count + 1);
          }}
        />
      : null}
    </>
  );
};

export default ErrandLoader;
