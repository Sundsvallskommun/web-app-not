'use client';

import { Button } from '@sk-web-gui/react';
import { RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand, SUSPENDED_STATUS } from '../../../config/supportmanagement';
import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';
import ConfirmErrandChangeModal from './confirm-errand-change-modal.component';
import { closing, reopening, resuming } from './errand-status-changes';
import ParkErrandModal from './park-errand-modal.component';
import { useTakeErrand } from './use-take-errand';

type Dialog = 'close' | 'park' | 'reopen';

/**
 * Closing the errand and parking or resuming it; reopening it once it is closed.
 * An open errand someone else has, or no one has, offers only taking it, as in the prototype.
 */
const ErrandActions = ({ errand }: { errand: StoredErrand }) => {
  const { t } = useTranslation();
  const [openDialog, setOpenDialog] = useState<Dialog>();
  const { save, saving } = useSaveErrand();
  const { take, saving: taking, isMine } = useTakeErrand(errand);
  const closeDialog = () => {
    setOpenDialog(undefined);
  };
  const isClosed = isClosedErrand(errand.status);

  const onResume = () =>
    save(errand, resuming(errand), {
      success: t('supporterrand:resume_errand.saved'),
      failure: t('supporterrand:resume_errand.failed'),
    });

  return (
    <div className="flex flex-wrap gap-16">
      {
        !isClosed && !isMine ?
          <Button
            variant="primary"
            color="vattjom"
            onClick={() => void take()}
            loading={taking}
            loadingText={t('common:saving')}
          >
            {t('supporterrand:assign_errand.take')}
          </Button>
          // FIXME extract this nested ternary into a component to avoid the "too many nested ternaries" sonarcloud complaint
        : isClosed ?
          <Button
            variant="primary"
            color="vattjom"
            leftIcon={<RefreshCw />}
            onClick={() => {
              setOpenDialog('reopen');
            }}
          >
            {t('supporterrand:header.reopen')}
          </Button>
        : <>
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
              <Button
                variant="secondary"
                onClick={() => void onResume()}
                loading={saving}
                loadingText={t('common:saving')}
              >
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
          </>

      }
      {openDialog === 'close' ?
        <ConfirmErrandChangeModal
          errand={errand}
          changes={closing(errand)}
          title={t('supporterrand:close_errand.title')}
          question={t('supporterrand:close_errand.confirm')}
          confirmLabel={t('supporterrand:header.close')}
          messages={{ success: t('supporterrand:close_errand.saved'), failure: t('supporterrand:close_errand.failed') }}
          onClose={closeDialog}
        />
      : null}
      {openDialog === 'reopen' ?
        <ConfirmErrandChangeModal
          errand={errand}
          changes={reopening(errand)}
          title={t('supporterrand:reopen_errand.title')}
          question={t('supporterrand:reopen_errand.confirm')}
          confirmLabel={t('supporterrand:reopen_errand.confirm_button')}
          messages={{
            success: t('supporterrand:reopen_errand.saved'),
            failure: t('supporterrand:reopen_errand.failed'),
          }}
          onClose={closeDialog}
        />
      : null}
      {openDialog === 'park' ?
        <ParkErrandModal errand={errand} onClose={closeDialog} />
      : null}
    </div>
  );
};

export default ErrandActions;
