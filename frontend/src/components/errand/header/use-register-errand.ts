'use client';

import { createSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useFormContext } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { ErrandFormValues } from '../form/errand-form-values';
import { ERRAND_FIELDS, errandChanges } from '../save/errand-field-changes';

/**
 * Registers the new errand with what the handler has filled in, assigned to them, and opens it as stored, where the
 * parts that need a stored errand (stakeholders, places, files, to-dos) can be added. Every field of the errand form
 * is sent as it is saved on an existing errand; one the backend cannot create an errand with is refused (400), not
 * dropped.
 */
export const useRegisterErrand = () => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const router = useRouter();
  const { getValues, reset, trigger } = useFormContext<ErrandFormValues>();
  const [registering, setRegistering] = useState(false);

  const registerErrand = async () => {
    if (!(await trigger(ERRAND_FIELDS, { shouldFocus: true }))) return;
    setRegistering(true);
    try {
      const sent = getValues();
      const { errandNumber } = await createSupportErrand(errandChanges(sent, ERRAND_FIELDS));
      if (!errandNumber) throw new Error('The new errand has no errand number');
      // Saved: leaving the page no longer asks.
      reset(sent);
      toast({ status: 'success', message: t('supporterrand:register_errand.registered', { errandNumber }) });
      router.replace(`/arende/${encodeURIComponent(errandNumber)}`);
    } catch {
      toast({ status: 'error', message: t('supporterrand:register_errand.failed') });
      setRegistering(false);
    }
  };

  return { registerErrand, registering };
};
