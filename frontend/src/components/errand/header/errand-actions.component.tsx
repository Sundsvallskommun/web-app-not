'use client';

import { Button } from '@sk-web-gui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { CLOSED_ERRAND_STATUSES, SUSPENDED_STATUS } from '../../../config/supportmanagement';
import CloseErrandModal from './close-errand-modal.component';
import { resuming } from './errand-status-changes';
import ParkErrandModal from './park-errand-modal.component';
import { StoredErrand } from './stored-errand';
import { useSaveErrand } from './use-save-errand';

/** Closing the errand, and parking or resuming it. A closed errand offers neither. */
const ErrandActions = ({ errand }: { errand: StoredErrand }) => {
  const { t } = useTranslation();
  const [openDialog, setOpenDialog] = useState<'close' | 'park'>();
  const { save, saving } = useSaveErrand();
  const closeDialog = () => {
    setOpenDialog(undefined);
  };

  if (errand.status && CLOSED_ERRAND_STATUSES.has(errand.status)) return null;

  const onResume = () =>
    save(errand.id, resuming(errand), {
      success: t('supporterrand:resume_errand.saved'),
      failure: t('supporterrand:resume_errand.failed'),
    });

  return (
    <div className="flex flex-wrap gap-16">
      <Button
        variant="primary"
        color="vattjom"
        onClick={() => {
          setOpenDialog('close');
        }}
      >
        {t('supporterrand:header.close')}
      </Button>
      {errand.status === SUSPENDED_STATUS ?
        <Button variant="secondary" onClick={() => void onResume()} loading={saving} loadingText={t('common:saving')}>
          {t('supporterrand:header.resume')}
        </Button>
      : <Button
          variant="secondary"
          onClick={() => {
            setOpenDialog('park');
          }}
        >
          {t('supporterrand:header.park')}
        </Button>
      }
      {openDialog === 'close' ?
        <CloseErrandModal errand={errand} onClose={closeDialog} />
      : null}
      {openDialog === 'park' ?
        <ParkErrandModal errand={errand} onClose={closeDialog} />
      : null}
    </div>
  );
};

export default ErrandActions;
