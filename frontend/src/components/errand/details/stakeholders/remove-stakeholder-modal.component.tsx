'use client';

import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface RemoveStakeholderModalProps {
  name: string;
  onRemove: () => void;
  saving: boolean;
  onClose: () => void;
}

/** Asks before a stakeholder is removed from the errand. */
const RemoveStakeholderModal = ({ name, onRemove, saving, onClose }: RemoveStakeholderModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal
      show
      onClose={onClose}
      label={t('supporterrand:stakeholder.remove_title', { name })}
      className="w-[48rem] max-w-full"
    >
      <Modal.Content>
        <p className="m-0">{t('supporterrand:stakeholder.remove_question', { name })}</p>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button variant="primary" color="error" onClick={onRemove} loading={saving} loadingText={t('common:saving')}>
          {t('supporterrand:stakeholder.remove')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default RemoveStakeholderModal;
