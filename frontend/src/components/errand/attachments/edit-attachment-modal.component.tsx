'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Button, FormControl, FormLabel, Modal, Select } from '@sk-web-gui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PurposeOption } from './attachment-helpers';

interface EditAttachmentModalProps {
  attachment: SupportErrandAttachment;
  purposes: PurposeOption[];
  onSave: (purposeId: string) => void;
  saving: boolean;
  onClose: () => void;
}

/**
 * "Redigera bilaga": changes what the attachment is for. Its name cannot be changed, and SupportManagement cannot take
 * a purpose away, so there is no "no purpose" choice once one is set.
 */
const EditAttachmentModal = ({ attachment, purposes, onSave, saving, onClose }: EditAttachmentModalProps) => {
  const { t } = useTranslation();
  const current = attachment.purpose?.id ?? '';
  const [purposeId, setPurposeId] = useState(current);

  return (
    <Modal show onClose={onClose} label={t('supporterrand:attachments.edit')} className="w-[48rem] max-w-full">
      <Modal.Content className="flex flex-col gap-20">
        <p className="m-0 break-words font-bold">{attachment.fileName ?? t('supporterrand:attachments.unnamed')}</p>
        <FormControl id="attachment-purpose" className="w-full">
          <FormLabel>{t('supporterrand:attachments.purpose')}</FormLabel>
          <Select
            className="w-full"
            value={purposeId}
            onChange={(event) => {
              setPurposeId(event.target.value);
            }}
          >
            {current ? null : (
              <Select.Option value="" disabled>
                {t('supporterrand:attachments.choose_purpose')}
              </Select.Option>
            )}
            {purposes.map((purpose) => (
              <Select.Option key={purpose.id} value={purpose.id}>
                {purpose.label}
              </Select.Option>
            ))}
          </Select>
        </FormControl>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => {
            onSave(purposeId);
          }}
          disabled={!purposeId || purposeId === current}
          loading={saving}
          loadingText={t('common:saving')}
        >
          {t('supporterrand:attachments.save')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default EditAttachmentModal;
