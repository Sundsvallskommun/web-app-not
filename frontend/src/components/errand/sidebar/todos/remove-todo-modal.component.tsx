'use client';

import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface RemoveTodoModalProps {
  title: string;
  onRemove: () => void;
  saving: boolean;
  onClose: () => void;
}

/** Asks before a to-do is removed; it cannot be brought back. Its files stay on the errand. */
const RemoveTodoModal = ({ title, onRemove, saving, onClose }: RemoveTodoModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal show onClose={onClose} label={t('supporterrand:todos.remove_title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <p className="m-0 break-words">{t('supporterrand:todos.remove_question', { title })}</p>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button variant="primary" color="error" onClick={onRemove} loading={saving} loadingText={t('common:saving')}>
          {t('supporterrand:todos.remove')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default RemoveTodoModal;
