'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';

import { isClosedErrand } from '../../config/supportmanagement';
import ErrandActivity from './activity/errand-activity.component';
import ErrandDetails from './details/errand-details.component';
import ErrandStatusBanner from './errand-status-banner.component';
import ErrandForm from './form/errand-form.component';
import ErrandHeader from './header/errand-header.component';
import ErrandMeasures from './measures/errand-measures.component';
import LeaveErrandGuard from './save/leave-errand-guard.component';
import ErrandSidebar from './sidebar/errand-sidebar.component';

interface ErrandViewProps {
  /** The errand to show; left out when registering a new errand (/registrera). */
  errand?: EnrichedSupportErrand;
}

/** The errand layout, shared by an existing errand (/arende) and a new, empty one (/registrera). */
const ErrandView = ({ errand }: ErrandViewProps) => {
  return (
    <ErrandForm errand={errand}>
      <LeaveErrandGuard />
      <div className="flex flex-col grow">
        <ErrandHeader errand={errand} />
        <div className="flex flex-col lg:flex-row grow">
          <div className="bg-background-100 lg:grow min-w-0 py-56 px-40 flex flex-col gap-24">
            <ErrandStatusBanner errand={errand} />
            <ErrandDetails errandId={errand?.id} locked={isClosedErrand(errand?.status)} />
            <ErrandMeasures errand={errand} />
            <ErrandActivity />
          </div>
          <ErrandSidebar errand={errand} />
        </div>
      </div>
    </ErrandForm>
  );
};

export default ErrandView;
