'use client';

import { Button } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useFormContext, useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { ErrandFormValues } from '../form/errand-form-values';
import { ERRAND_FIELDS, errandChanges } from '../save/errand-field-changes';
import { sameValue } from '../save/same-value';
import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';

/**
 * Saves every field the handler has changed in the errand form, in one errand update. A field that saves itself
 * (autosave) is saved here too if the handler gets there first; one that cannot be saved yet, such as a categorization
 * picked only part of the way, says why.
 */
const ErrandSaveButton = ({ errand }: { errand: StoredErrand }) => {
  const { t } = useTranslation();
  const { control, getFieldState, getValues, resetField, trigger } = useFormContext<ErrandFormValues>();
  const formState = useFormState({ control });
  const { save, saving } = useSaveErrand();
  const changedFields = ERRAND_FIELDS.filter((name) => getFieldState(name, formState).isDirty);
  // An autosave may be under way; saving the same change again would only bump the version.
  const autosaving = useErrandStore((store) => store.pendingSaves > 0);

  const onSave = async () => {
    if (!(await trigger(changedFields, { shouldFocus: true }))) return;
    const sent = getValues();
    const outcome = await save(errand, errandChanges(sent, changedFields), {
      success: t('supporterrand:save_errand.saved'),
      failure: t('supporterrand:save_errand.failed'),
    });
    if (outcome !== 'saved') return;
    // A field changed again while it was being saved stays changed.
    changedFields
      .filter((name) => sameValue(getValues(name), sent[name]))
      .forEach((name) => {
        resetField(name, { defaultValue: sent[name] });
      });
  };

  return (
    <Button
      variant="primary"
      disabled={changedFields.length === 0 || autosaving || isClosedErrand(errand.status)}
      loading={saving}
      loadingText={t('common:saving')}
      onClick={() => void onSave()}
    >
      {t('common:save')}
    </Button>
  );
};

export default ErrandSaveButton;
