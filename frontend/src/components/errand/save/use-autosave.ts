'use client';

import { useErrandStore } from '@stores/index';
import { useEffect, useEffectEvent, useRef } from 'react';
import { useFormContext, useFormState, useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { ErrandFormValues } from '../form/errand-form-values';
import { errandChanges } from './errand-field-changes';
import { sameValue } from './same-value';
import { isStoredErrand } from './stored-errand';
import { useSaveErrand } from './use-save-errand';

type AutosavedField = 'labels' | 'description' | 'channel';

interface AutosaveOptions<Name extends AutosavedField> {
  /** How long the field must rest before it is saved, in ms: 0 for a pick, longer for typing. */
  delay: number;
  /** Whether the value can be saved yet, as a categorization picked only part of the way cannot. */
  ready?: (value: ErrandFormValues[Name]) => boolean;
}

/**
 * Saves a field of the errand form on its own once it has changed and rested, through the errand's save queue, as
 * `errandChanges` saves it.
 * Nothing is saved on a new errand, a closed one, or one someone else has changed (stale). Once the errand has gone
 * stale, nothing more is saved from this form, even after the store holds a fresh errand: the reload remounts it.
 *
 * When the save is done the field counts as saved, unless the handler changed it again meanwhile: then it stays
 * changed, and is saved again once it rests. A change still resting when the field unmounts, as when the handler
 * leaves the errand, is sent at once rather than dropped.
 */
export const useAutosave = <Name extends AutosavedField>(name: Name, { delay, ready }: AutosaveOptions<Name>) => {
  const { t } = useTranslation();
  const { control, getFieldState, getValues, resetField } = useFormContext<ErrandFormValues>();
  const value = useWatch({ control, name });
  const formState = useFormState({ control, name });
  const changed = getFieldState(name, formState).isDirty;
  const errand = useErrandStore((store) => store.errand);
  const stale = useErrandStore((store) => store.stale);
  const { save } = useSaveErrand();
  // A change is resting: a timer is set for it and has not fired.
  const resting = useRef(false);
  const discarded = useRef(false);

  const due = isStoredErrand(errand) && !isClosedErrand(errand.status) && !stale && changed && (ready?.(value) ?? true);

  // Sees this render's errand and options when the timer fires, without restarting the timer when they change.
  // Success shows in the header only; a failure is also told as a toast.
  const saveField = useEffectEvent(() => {
    if (!resting.current || discarded.current || !due || !isStoredErrand(errand)) return;
    resting.current = false;
    const savedValue = getValues(name);
    void save(errand, errandChanges(getValues(), [name]), { failure: t('supporterrand:save_errand.failed') }).then(
      (outcome) => {
        if (outcome === 'saved' && sameValue(getValues(name), savedValue)) {
          resetField(name, { defaultValue: savedValue });
        }
      }
    );
  });

  useEffect(() => {
    if (stale) discarded.current = true;
  }, [stale]);

  // `value` restarts the timer, so the field is saved only once it has rested.
  useEffect(() => {
    if (!due) {
      resting.current = false;
      return;
    }
    resting.current = true;
    const timer = setTimeout(() => {
      saveField();
    }, delay);
    return () => {
      clearTimeout(timer);
    };
  }, [due, value, delay]);

  // Leaving mid-rest sends the change at once. Separate from the timer's effect, whose cleanup also runs on every change.
  useEffect(
    () => () => {
      saveField();
    },
    []
  );
};
