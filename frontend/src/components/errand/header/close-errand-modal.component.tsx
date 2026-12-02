'use client';

import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { closing } from './errand-status-changes';
import { StoredErrand } from './stored-errand';
import { useSaveErrand } from './use-save-errand';

interface CloseErrandModalProps {
  errand: StoredErrand;
  onClose: () => void;
}

/** Asks the handler to confirm closing the errand, then closes it. */
const CloseErrandModal = ({ errand, onClose }: CloseErrandModalProps) => {
  const { t } = useTranslation();
  const { save, saving } = useSaveErrand();

  const onConfirm = async () => {
    const saved = await save(errand.id, closing(errand), {
      success: t('supporterrand:close_errand.saved'),
      failure: t('supporterrand:close_errand.failed'),
    });
    if (saved) onClose();
  };

  return (
    <Modal show onClose={onClose} label={t('supporterrand:close_errand.title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <p className="m-0">{t('supporterrand:close_errand.confirm')}</p>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => void onConfirm()}
          loading={saving}
          loadingText={t('common:saving')}
        >
          {t('supporterrand:header.close')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default CloseErrandModal;
