'use client';

import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';
import { Button, Modal } from '@sk-web-gui/react';
import { useState } from 'react';
import { FormProvider, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { emptyDraft, PRIVATE, StakeholderDraft, toDraft } from './stakeholder-draft';
import StakeholderFields from './stakeholder-fields.component';
import StakeholderSearch from './stakeholder-search.component';

interface StakeholderModalProps {
  title: string;
  /** Left out to add one. */
  stakeholder?: EnrichedSupportStakeholder;
  /** Saves what the handler entered; the dialog stays open meanwhile, and closes when it is done. */
  onSave: (draft: StakeholderDraft) => void;
  saving: boolean;
  onClose: () => void;
}

/**
 * Adds a stakeholder, found by its number or entered by hand, or edits one. A person and a company are handled alike.
 */
const StakeholderModal = ({ title, stakeholder, onSave, saving, onClose }: StakeholderModalProps) => {
  const { t } = useTranslation();
  const form = useForm<StakeholderDraft>({
    defaultValues: stakeholder ? toDraft(stakeholder) : emptyDraft(PRIVATE),
    mode: 'onTouched',
  });
  const [searching, setSearching] = useState(!stakeholder);

  const showDetails = (draft: StakeholderDraft) => {
    form.reset(draft);
    setSearching(false);
  };

  const submit = form.handleSubmit(onSave);

  return (
    <Modal show onClose={onClose} label={title} className="w-[64rem] max-w-full">
      <FormProvider {...form}>
        <Modal.Content>
          {searching ?
            <StakeholderSearch
              onFound={showDetails}
              onManual={(type) => {
                showDetails(emptyDraft(type));
              }}
            />
          : <StakeholderFields />}
        </Modal.Content>
        <Modal.Footer>
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            {t('common:cancel')}
          </Button>
          {searching ? null : (
            <Button
              variant="primary"
              color="vattjom"
              loading={saving}
              loadingText={t('common:saving')}
              onClick={() => void submit()}
            >
              {stakeholder ? t('common:save') : t('supporterrand:stakeholder.add')}
            </Button>
          )}
        </Modal.Footer>
      </FormProvider>
    </Modal>
  );
};

export default StakeholderModal;
