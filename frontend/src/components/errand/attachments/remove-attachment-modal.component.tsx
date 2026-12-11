'use client';

import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

interface RemoveAttachmentModalProps {
  name: string;
  onRemove: () => void;
  saving: boolean;
  onClose: () => void;
}

/** Asks before an attachment is removed from the errand; it cannot be brought back. */
const RemoveAttachmentModal = ({ name, onRemove, saving, onClose }: RemoveAttachmentModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal show onClose={onClose} label={t('supporterrand:attachments.remove_title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <p className="m-0 break-words">{t('supporterrand:attachments.remove_question', { name })}</p>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button variant="primary" color="error" onClick={onRemove} loading={saving} loadingText={t('common:saving')}>
          {t('supporterrand:attachments.remove')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default RemoveAttachmentModal;
