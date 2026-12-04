'use client';

import { useUserStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { assigning } from './errand-status-changes';
import { StoredErrand } from './stored-errand';
import { useSaveErrand } from './use-save-errand';

/** Whether the signed-in handler has the errand, and a way for them to take it. */
export const useTakeErrand = (errand: StoredErrand) => {
  const { t } = useTranslation();
  const myUsername = useUserStore((store) => store.user.username);
  const { save, saving } = useSaveErrand();

  const take = () =>
    save(errand, assigning(errand, myUsername), {
      success: t('supporterrand:assign_errand.taken'),
      failure: t('supporterrand:assign_errand.failed'),
    });

  return { take, saving, isMine: !!myUsername && errand.assignedUserId === myUsername };
};
