'use client';

import { Button } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useFormContext, useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { ErrandFormValues } from '../form/errand-form-values';
import { relabeling } from '../save/errand-label-changes';
import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';

/**
 * Saves what the handler has changed in the errand form. The categorization saves itself once it is complete, so here
 * the button mostly says why an incomplete one cannot be saved; fields without autosave will be saved by it.
 */
const ErrandSaveButton = ({ errand }: { errand: StoredErrand }) => {
  const { t } = useTranslation();
  const { control, getFieldState, getValues, resetField, trigger } = useFormContext<ErrandFormValues>();
  const formState = useFormState({ control, name: 'labels' });
  const { save, saving } = useSaveErrand();
  const changed = getFieldState('labels', formState).isDirty;
  // An autosave may be under way; saving the same change again would only bump the version.
  const autosaving = useErrandStore((store) => store.pendingSaves > 0);

  const onSave = async () => {
    if (!(await trigger('labels', { shouldFocus: true }))) return;
    const outcome = await save(errand, relabeling(getValues('labels')), {
      success: t('supporterrand:save_errand.saved'),
      failure: t('supporterrand:save_errand.failed'),
    });
    if (outcome === 'saved') {
      resetField('labels', { defaultValue: useErrandStore.getState().errand?.labels ?? [] });
    }
  };

  return (
    <Button
      variant="primary"
      disabled={!changed || autosaving || isClosedErrand(errand.status)}
      loading={saving}
      loadingText={t('common:saving')}
      onClick={() => void onSave()}
    >
      {t('common:save')}
    </Button>
  );
};

export default ErrandSaveButton;
