'use client';

import { EnrichedSupportErrand, SupportMetadataStatus } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { Button, FormControl, FormLabel, Modal, Select, useSnackbar } from '@sk-web-gui/react';
import { useErrandStore, useMetadataStore } from '@stores/index';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

interface ChangeStatusModalProps {
  errand: EnrichedSupportErrand;
  onClose: () => void;
}

const bySortOrder = (first: SupportMetadataStatus, second: SupportMetadataStatus) =>
  (first.sortOrder ?? Number.MAX_SAFE_INTEGER) - (second.sortOrder ?? Number.MAX_SAFE_INTEGER);

/** Lets the handler pick another of the namespace's statuses for the errand and saves it. */
const ChangeStatusModal = ({ errand, onClose }: ChangeStatusModalProps) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const statuses = useMetadataStore((store) => store.supportMetadata?.statuses);
  const setErrand = useErrandStore((store) => store.setErrand);
  const [status, setStatus] = useState(errand.status ?? '');
  const [saving, setSaving] = useState(false);

  const options = (statuses ?? []).filter((option) => !option.deprecated).sort(bySortOrder);
  const displayNameOf = (name: string) => options.find((option) => option.name === name)?.displayName ?? name;

  const save = () => {
    if (!errand.id || status === errand.status) {
      onClose();
      return;
    }
    setSaving(true);
    updateSupportErrand(errand.id, { status })
      .then((saved) => {
        setErrand(saved);
        toast({
          status: 'success',
          message: t('supporterrand:change_status.saved', { status: displayNameOf(status) }),
        });
        onClose();
      })
      .catch(() => {
        toast({ status: 'error', message: t('supporterrand:change_status.failed') });
      })
      .finally(() => {
        setSaving(false);
      });
  };

  return (
    <Modal show onClose={onClose} label={t('supporterrand:change_status.title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <FormControl id="errand-status" className="w-full">
          <FormLabel>{t('supporterrand:change_status.label')}</FormLabel>
          <Select
            className="w-full"
            value={status}
            onChange={(event) => {
              setStatus(event.target.value);
            }}
          >
            {options.map((option) => (
              <Select.Option key={option.name} value={option.name}>
                {option.displayName ?? option.name}
              </Select.Option>
            ))}
          </Select>
        </FormControl>
        <span className="text-small text-gray-700">
          Använd knapparna Parkera ärende och Avsluta ärende för att parkera eller avsluta.
        </span>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button variant="primary" color="vattjom" onClick={save} loading={saving} loadingText={t('common:saving')}>
          {t('common:save')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ChangeStatusModal;
