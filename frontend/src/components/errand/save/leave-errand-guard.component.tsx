'use client';

import { Button, Modal } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../form/errand-form-values';
import { useConfirmLeave } from './use-confirm-leave';
import { useWarnBeforeUnload } from './use-warn-before-unload';

/**
 * Guards changes in the errand form the handler has not saved when they leave the errand: following a link in the
 * app or going back asks first, and leaving the page altogether makes the browser ask. A change autosave is about to
 * send is sent as the errand unmounts, so leaving anyway keeps it.
 */
const LeaveErrandGuard = () => {
  const { t } = useTranslation();
  const { isDirty } = useFormState<ErrandFormValues>();
  const saving = useErrandStore((store) => store.pendingSaves > 0);

  useWarnBeforeUnload(saving || isDirty);
  const { leaving, stay, leave } = useConfirmLeave(isDirty);

  if (!leaving) return null;
  return (
    <Modal show onClose={stay} label={t('supporterrand:leave_errand.title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <p className="m-0">{t('supporterrand:leave_errand.question')}</p>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={stay}>
          {t('supporterrand:leave_errand.stay')}
        </Button>
        <Button variant="primary" color="vattjom" onClick={leave}>
          {t('supporterrand:leave_errand.leave')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default LeaveErrandGuard;
