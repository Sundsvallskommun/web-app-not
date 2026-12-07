'use client';

import { UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';
import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';

interface ConfirmErrandChangeModalProps {
  errand: StoredErrand;
  /** The change to save once the handler confirms. */
  changes: UpdateSupportErrandDto;
  title: string;
  question: string;
  confirmLabel: string;
  messages: { success: string; failure: string };
  onClose: () => void;
}

/** Asks the handler to confirm a change to the errand, such as closing or reopening it, then saves it. */
const ConfirmErrandChangeModal = ({
  errand,
  changes,
  title,
  question,
  confirmLabel,
  messages,
  onClose,
}: ConfirmErrandChangeModalProps) => {
  const { t } = useTranslation();
  const { save, saving } = useSaveErrand();

  const onConfirm = async () => {
    if ((await save(errand, changes, messages)) !== 'failed') onClose();
  };

  return (
    <Modal show onClose={onClose} label={title} className="w-[48rem] max-w-full">
      <Modal.Content>
        <p className="m-0">{question}</p>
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
          {confirmLabel}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ConfirmErrandChangeModal;
