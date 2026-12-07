'use client';

import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import ErrandSavedAt from './errand-saved-at.component';

/** Whether the errand is being saved, failed to save, or when it was last saved. Read out as it changes. */
const ErrandSaveStatus = ({ savedAt }: { savedAt?: string }) => {
  const { t } = useTranslation();
  const saving = useErrandStore((store) => store.pendingSaves > 0);
  const failed = useErrandStore((store) => store.saveFailed);

  return (
    <span role="status" className="inline-flex">
      {saving ?
        <span className="text-small whitespace-nowrap">{t('supporterrand:header.saving')}</span>
      : failed ?
        <span className="text-small text-error-text-primary whitespace-nowrap">
          {t('supporterrand:header.save_failed')}
        </span>
      : savedAt ?
        <ErrandSavedAt savedAt={savedAt} />
      : null}
    </span>
  );
};

export default ErrandSaveStatus;
