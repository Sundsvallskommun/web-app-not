'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

interface ErrandViewProps {
  /** The errand to show; left out when registering a new errand (/registrera). */
  errand?: EnrichedSupportErrand;
}

/** The errand layout, shared by an existing errand (/arende) and a new, empty one (/registrera). */
const ErrandView = ({ errand }: ErrandViewProps) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-24">
      <h1>{errand ? (errand.title ?? errand.errandNumber) : t('supporterrand:new_errand')}</h1>
      {errand?.errandNumber ?
        <p>
          {t('supporterrand:field.errandNumber')}: {errand.errandNumber}
        </p>
      : null}
    </div>
  );
};

export default ErrandView;
