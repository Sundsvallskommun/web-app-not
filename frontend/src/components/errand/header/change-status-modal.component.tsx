'use client';

import { SupportMetadataStatus } from '@data-contracts/backend/data-contracts';
import { Button, FormControl, FormHelperText, FormLabel, Modal, Select } from '@sk-web-gui/react';
import { useMetadataStore } from '@stores/index';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { STATUSES_SET_BY_BUTTONS } from '../../../config/supportmanagement';
import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';
import { statusChange } from './errand-status-changes';

interface ChangeStatusModalProps {
  errand: StoredErrand;
  onClose: () => void;
}

const bySortOrder = (first: SupportMetadataStatus, second: SupportMetadataStatus) =>
  (first.sortOrder ?? Number.MAX_SAFE_INTEGER) - (second.sortOrder ?? Number.MAX_SAFE_INTEGER);

/** Lets the handler pick another of the namespace's statuses, except those that have their own buttons. */
const ChangeStatusModal = ({ errand, onClose }: ChangeStatusModalProps) => {
  const { t } = useTranslation();
  const statuses = useMetadataStore((store) => store.supportMetadata?.statuses);
  const { save, saving } = useSaveErrand();

  const options = (statuses ?? [])
    .filter((option) => !option.deprecated && !STATUSES_SET_BY_BUTTONS.has(option.name))
    .sort(bySortOrder);
  const offersCurrent = options.some((option) => option.name === errand.status);
  const [status, setStatus] = useState(offersCurrent ? (errand.status ?? '') : '');
  const displayNameOf = (name: string) => options.find((option) => option.name === name)?.displayName ?? name;

  const onSave = async () => {
    if (status === errand.status) {
      onClose();
      return;
    }
    const outcome = await save(errand, statusChange(errand, status), {
      success: t('supporterrand:change_status.saved', { status: displayNameOf(status) }),
      failure: t('supporterrand:change_status.failed'),
    });
    if (outcome !== 'failed') onClose();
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
            {offersCurrent ? null : (
              <Select.Option value="" disabled>
                {t('supporterrand:change_status.choose')}
              </Select.Option>
            )}
            {options.map((option) => (
              <Select.Option key={option.name} value={option.name}>
                {option.displayName ?? option.name}
              </Select.Option>
            ))}
          </Select>
          <FormHelperText>{t('supporterrand:change_status.hint')}</FormHelperText>
        </FormControl>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => void onSave()}
          disabled={!status}
          loading={saving}
          loadingText={t('common:saving')}
        >
          {t('common:save')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ChangeStatusModal;
