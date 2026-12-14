'use client';

import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { MeasureKind } from './measure-helpers';

interface RemoveMeasureModalProps {
  /** Also asks before a note is removed, which is the same question. */
  kind?: MeasureKind | 'notes';
  title: string;
  onRemove: () => void;
  saving: boolean;
  onClose: () => void;
}

/** Asks before a to-do or an action for the customer is removed; it cannot be brought back. Its files stay on the errand. */
const RemoveMeasureModal = ({ kind = 'todos', title, onRemove, saving, onClose }: RemoveMeasureModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal show onClose={onClose} label={t(`supporterrand:${kind}.remove_title`)} className="w-[48rem] max-w-full">
      <Modal.Content>
        <p className="m-0 break-words">{t(`supporterrand:${kind}.remove_question`, { title })}</p>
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

export default RemoveMeasureModal;
