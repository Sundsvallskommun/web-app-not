'use client';

import { UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';
import { useErrandStore } from '@stores/index';
import { useEffect, useEffectEvent } from 'react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { ErrandFormValues } from '../form/errand-form-values';
import { isStoredErrand } from './stored-errand';
import { useSaveErrand } from './use-save-errand';

type AutosavedField = 'labels' | 'description';

interface AutosaveOptions<Name extends AutosavedField> {
  /** How long the field must rest before it is saved, in ms: 0 for a pick, longer for typing. */
  delay: number;
  /** The update that saves the value. */
  toChanges: (value: ErrandFormValues[Name]) => UpdateSupportErrandDto;
  /** Whether the value can be saved yet, as a categorization picked only part of the way cannot. */
  ready?: (value: ErrandFormValues[Name]) => boolean;
}

const sameValue = (first: unknown, second: unknown): boolean => JSON.stringify(first) === JSON.stringify(second);

/**
 * Saves a field of the errand form on its own once it has changed and rested, through the errand's save queue.
 * Nothing is saved on a new errand, a closed one, or one someone else has changed (stale).
 *
 * When the save is done the field counts as saved, unless the handler changed it again meanwhile: then it stays
 * changed, and is saved again once it rests.
 */
export const useAutosave = <Name extends AutosavedField>(
  name: Name,
  { delay, toChanges, ready }: AutosaveOptions<Name>
) => {
  const { t } = useTranslation();
  const { control, getFieldState, getValues, resetField } = useFormContext<ErrandFormValues>();
  const value = useWatch({ control, name });
  const formState = useFormState({ control, name });
  const changed = getFieldState(name, formState).isDirty;
  const errand = useErrandStore((store) => store.errand);
  const stale = useErrandStore((store) => store.stale);
  const { save } = useSaveErrand();

  const due = isStoredErrand(errand) && !isClosedErrand(errand.status) && !stale && changed && (ready?.(value) ?? true);

  // Sees this render's errand and options when the timer fires, without restarting the timer when they change.
  // Success shows in the header only; a failure is also told as a toast.
  const saveField = useEffectEvent(() => {
    if (!isStoredErrand(errand)) return;
    const savedValue = getValues(name);
    void save(errand, toChanges(savedValue), { failure: t('supporterrand:save_errand.failed') }).then((outcome) => {
      if (outcome === 'saved' && sameValue(getValues(name), savedValue)) {
        resetField(name, { defaultValue: savedValue });
      }
    });
  });

  // `value` restarts the timer, so the field is saved only once it has rested.
  useEffect(() => {
    if (!due) return;
    const timer = setTimeout(() => {
      saveField();
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [due, value, delay]);
};
