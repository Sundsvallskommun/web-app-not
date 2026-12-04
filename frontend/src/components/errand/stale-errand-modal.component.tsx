'use client';

import { getSupportErrandById } from '@services/supportmanagement/support-errand-service';
import { Button, Modal, useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface StaleErrandModalProps {
  errandId: string;
  onReloaded: () => void;
}

/**
 * Shown when a save was refused because someone else changed the errand since it was read.
 * The handler reads the errand again and then redoes the change on what is there now.
 */
const StaleErrandModal = ({ errandId, onReloaded }: StaleErrandModalProps) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const setErrand = useErrandStore((store) => store.setErrand);
  const [loading, setLoading] = useState(false);

  const reload = async () => {
    setLoading(true);
    try {
      setErrand(await getSupportErrandById(errandId));
      onReloaded();
    } catch {
      toast({ status: 'error', message: t('supporterrand:stale.failed') });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      show
      label={t('supporterrand:stale.title')}
      hideClosebutton
      disableCloseOutside
      className="w-[48rem] max-w-full"
    >
      <Modal.Content>
        <p className="m-0">{t('supporterrand:stale.explanation')}</p>
      </Modal.Content>
      <Modal.Footer>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => void reload()}
          loading={loading}
          loadingText={t('supporterrand:stale.reloading')}
        >
          {t('supporterrand:stale.reload')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default StaleErrandModal;
