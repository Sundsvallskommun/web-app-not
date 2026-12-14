'use client';

import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import CollapsibleErrandCard from '../collapsible-errand-card.component';
import ChannelField from './channel-field.component';
import DescriptionField from './description-field.component';
import ErrandDetailsSummary from './errand-details-summary.component';
import ErrandTypeField from './errand-type/errand-type-field.component';
import PlaceSection from './place/place-section.component';
import { CONTACT_ROLE, isPrimary, PRIMARY_ROLE } from './stakeholders/stakeholder-helpers';
import StakeholderSection from './stakeholders/stakeholder-section.component';

interface ErrandDetailsProps {
  /** Left out for a new errand. */
  errandId?: string;
  /** Shows the details without letting them be changed. */
  locked: boolean;
}

/** "Uppgifter": who the errand concerns and what it is about. */
const ErrandDetails = ({ errandId, locked }: ErrandDetailsProps) => {
  const { t } = useTranslation();
  const stakeholders = useErrandStore((store) => store.errand?.stakeholders) ?? [];
  const places = useErrandStore((store) => store.errand?.places) ?? [];
  // Stakeholders and places are saved on a stored errand, so a new one gets them once it is registered.
  const lockedUntilStored = locked || !errandId;

  return (
    <CollapsibleErrandCard title={t('supporterrand:details.title')} summary={<ErrandDetailsSummary places={places} />}>
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-32 xl:gap-0">
        <div className="min-w-0 xl:pr-32 xl:border-r-1 border-divider">
          <StakeholderSection
            title={t('supporterrand:details.owners')}
            emptyText={t('supporterrand:details.no_owners')}
            role={PRIMARY_ROLE}
            addLabel={t('supporterrand:stakeholder.add_owner')}
            stakeholders={stakeholders.filter(isPrimary)}
            locked={lockedUntilStored}
          />
          <StakeholderSection
            title={t('supporterrand:details.other_parties')}
            emptyText={t('supporterrand:details.no_other_parties')}
            role={CONTACT_ROLE}
            addLabel={t('supporterrand:stakeholder.add_party')}
            stakeholders={stakeholders.filter((stakeholder) => !isPrimary(stakeholder))}
            showRoles
            locked={lockedUntilStored}
          />
        </div>
        <div className="min-w-0 xl:pl-32 flex flex-col gap-24">
          <ErrandTypeField disabled={locked} />
          <ChannelField disabled={locked} />
          <DescriptionField disabled={locked} />
          <PlaceSection places={places} locked={lockedUntilStored} />
        </div>
      </div>
    </CollapsibleErrandCard>
  );
};

export default ErrandDetails;
