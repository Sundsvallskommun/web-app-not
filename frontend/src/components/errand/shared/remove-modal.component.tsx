'use client';

import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface RemoveModalProps {
  title: string;
  question: string;
  /** The text of the button that removes. */
  removeLabel: string;
  onRemove: () => void;
  saving: boolean;
  onClose: () => void;
}

/** Asks before something, such as a stakeholder or a place, is removed from the errand. */
const RemoveModal = ({ title, question, removeLabel, onRemove, saving, onClose }: RemoveModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal show onClose={onClose} label={title} className="w-[48rem] max-w-full">
      <Modal.Content>
        <p className="m-0 break-words">{question}</p>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button variant="primary" color="error" onClick={onRemove} loading={saving} loadingText={t('common:saving')}>
          {removeLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default RemoveModal;
