'use client';

import { UpdateSupportErrandDtoPriorityEnum } from '@data-contracts/backend/data-contracts';
import { Button, FormControl, FormLabel, Modal, Select } from '@sk-web-gui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { PRIORITIES } from '../../../config/supportmanagement';
import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';

interface ChangePriorityModalProps {
  errand: StoredErrand;
  onClose: () => void;
}

// The generated contracts give each type its own priority enum, so the values are compared as strings.
const PRIORITY_VALUES: ReadonlySet<string> = new Set(PRIORITIES);

const isPriority = (value: string): value is UpdateSupportErrandDtoPriorityEnum => PRIORITY_VALUES.has(value);

/** Lets the errand's handler set another priority. */
const ChangePriorityModal = ({ errand, onClose }: ChangePriorityModalProps) => {
  const { t } = useTranslation();
  const { save, saving } = useSaveErrand();
  const savedPriority: string = errand.priority ?? '';
  const [priority, setPriority] = useState(savedPriority);

  const onSave = async () => {
    if (priority === savedPriority || !isPriority(priority)) {
      onClose();
      return;
    }
    const outcome = await save(
      errand,
      { priority },
      {
        success: t('supporterrand:change_priority.saved', { priority: t(`supporterrand:priority.${priority}`) }),
        failure: t('supporterrand:change_priority.failed'),
      }
    );
    if (outcome !== 'failed') onClose();
  };

  return (
    <Modal show onClose={onClose} label={t('supporterrand:change_priority.title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <FormControl id="errand-priority" className="w-full">
          <FormLabel>{t('supporterrand:change_priority.label')}</FormLabel>
          <Select
            className="w-full"
            value={priority}
            onChange={(event) => {
              setPriority(event.target.value);
            }}
          >
            {errand.priority ? null : (
              <Select.Option value="" disabled>
                {t('supporterrand:change_priority.choose')}
              </Select.Option>
            )}
            {PRIORITIES.map((option) => (
              <Select.Option key={option} value={option}>
                {t(`supporterrand:priority.${option}`)}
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
          onClick={() => void onSave()}
          disabled={!priority}
          loading={saving}
          loadingText={t('common:saving')}
        >
          {t('common:save')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ChangePriorityModal;
