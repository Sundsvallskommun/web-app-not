'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

import ErrandCard from './errand-card.component';
import ErrandStatusBanner from './errand-status-banner.component';
import ErrandHeader from './header/errand-header.component';
import Placeholder from './placeholder.component';
import ErrandSidebar from './sidebar/errand-sidebar.component';

interface ErrandViewProps {
  /** The errand to show; left out when registering a new errand (/registrera). */
  errand?: EnrichedSupportErrand;
}

/** The errand layout, shared by an existing errand (/arende) and a new, empty one (/registrera). */
const ErrandView = ({ errand }: ErrandViewProps) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col grow">
      <ErrandHeader errand={errand} />
      <div className="flex flex-col lg:flex-row grow">
        <div className="bg-background-100 lg:grow min-w-0 py-56 px-40 flex flex-col gap-24">
          <ErrandStatusBanner errand={errand} />
          <ErrandCard title={t('supporterrand:details.title')}>
            <Placeholder />
          </ErrandCard>
          <ErrandCard title={t('supporterrand:activity.title')}>
            <Placeholder />
          </ErrandCard>
        </div>
        <ErrandSidebar errand={errand} />
      </div>
    </div>
  );
};

export default ErrandView;
