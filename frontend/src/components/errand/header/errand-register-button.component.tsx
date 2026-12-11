'use client';

import { Button } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { useRegisterErrand } from './use-register-errand';

/** Stores the new errand: the Save button of an errand not registered yet. */
const ErrandRegisterButton = () => {
  const { t } = useTranslation();
  const { registerErrand, registering } = useRegisterErrand();

  return (
    <Button
      variant="primary"
      loading={registering}
      loadingText={t('common:saving')}
      onClick={() => void registerErrand()}
    >
      {t('supporterrand:register_errand.button')}
    </Button>
  );
};

export default ErrandRegisterButton;
