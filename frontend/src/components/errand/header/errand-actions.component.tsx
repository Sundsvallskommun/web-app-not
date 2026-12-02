'use client';

import { Button } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

/** Closing and parking the errand. Not wired up yet. */
const ErrandActions = () => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-wrap gap-16">
      <Button variant="primary" color="vattjom">
        {t('supporterrand:header.close')}
      </Button>
      <Button variant="secondary">{t('supporterrand:header.park')}</Button>
    </div>
  );
};

export default ErrandActions;
