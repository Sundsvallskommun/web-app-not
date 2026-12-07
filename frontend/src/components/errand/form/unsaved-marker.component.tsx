'use client';

import { Label } from '@sk-web-gui/react';
import { useFormContext, useFormState } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from './errand-form-values';

/** "Ej sparad" beside a field the handler has changed and that is not saved yet; it goes once the field is saved. */
const UnsavedMarker = ({ name }: { name: keyof ErrandFormValues }) => {
  const { t } = useTranslation();
  const { control, getFieldState } = useFormContext<ErrandFormValues>();
  const formState = useFormState({ control, name });
  if (!getFieldState(name, formState).isDirty) return null;
  return (
    <Label rounded inverted color="warning" className="whitespace-nowrap">
      {t('supporterrand:details.unsaved')}
    </Label>
  );
};

export default UnsavedMarker;
