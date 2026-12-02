'use client';

import { getSupportErrandByNumber } from '@services/supportmanagement/support-errand-service';
import { Spinner } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import ErrandLoadFailure from './errand-load-failure.component';
import ErrandView from './errand-view.component';
import { useLoadErrand } from './use-load-errand';

/** Fetches an existing errand by its number and shows it in the errand view. */
const ErrandLoader = ({ errandNumber }: { errandNumber: string }) => {
  const { t } = useTranslation();
  const state = useLoadErrand(errandNumber, getSupportErrandByNumber);
  const errand = useErrandStore((store) => store.errand);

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
  return <ErrandView errand={errand} />;
};

export default ErrandLoader;
