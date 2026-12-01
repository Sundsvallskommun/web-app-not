'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { Alert } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { CLOSED_ERRAND_STATUSES } from '../../config/supportmanagement';

/** Tells the handler that the errand is closed. Parked and handed-over errands will follow. */
const ErrandStatusBanner = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
  if (!errand?.status || !CLOSED_ERRAND_STATUSES.has(errand.status)) return null;
  return (
    <Alert type="neutral">
      <Alert.Content>
        <Alert.Content.Title>{t('supporterrand:banner.closed')}</Alert.Content.Title>
      </Alert.Content>
    </Alert>
  );
};

export default ErrandStatusBanner;
