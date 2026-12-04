'use client';

import { Pencil, RefreshCw, Trash2 } from 'lucide-react';
import { useWatch } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import CollapsibleErrandCard from '../collapsible-errand-card.component';
import { ErrandFormValues } from '../form/errand-form-values';
import DescriptionField from './description-field.component';
import ErrandDetailsSummary from './errand-details-summary.component';
import ErrandTypeField from './errand-type/errand-type-field.component';
import PlaceSection from './place/place-section.component';
import { useFacilities } from './place/use-facilities';
import { ItemMenuChoice } from './shared/item-menu.component';
import { isPrimary } from './stakeholders/stakeholder-helpers';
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
  const stakeholders = useWatch<ErrandFormValues, 'stakeholders'>({ name: 'stakeholders' });
  const facilities = useFacilities(errandId);
  const companyChoices: ItemMenuChoice[] = [
    { label: t('supporterrand:details.change_company'), icon: RefreshCw },
    { label: t('supporterrand:details.remove_company'), icon: Trash2 },
  ];
  const partyChoices: ItemMenuChoice[] = [
    { label: t('supporterrand:details.edit'), icon: Pencil },
    { label: t('supporterrand:details.remove'), icon: Trash2 },
  ];

  return (
    <CollapsibleErrandCard
      title={t('supporterrand:details.title')}
      summary={<ErrandDetailsSummary facilities={facilities} />}
    >
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-32 xl:gap-0">
        <div className="min-w-0 xl:pr-32 xl:border-r-1 border-divider">
          <StakeholderSection
            title={t('supporterrand:details.company')}
            emptyText={t('supporterrand:details.no_company')}
            stakeholders={stakeholders.filter(isPrimary)}
            addLabel={locked ? undefined : t('supporterrand:details.add_company')}
            menuChoices={locked ? undefined : companyChoices}
          />
          <StakeholderSection
            title={t('supporterrand:details.other_parties')}
            emptyText={t('supporterrand:details.no_other_parties')}
            stakeholders={stakeholders.filter((stakeholder) => !isPrimary(stakeholder))}
            showRoles
            addLabel={locked ? undefined : t('supporterrand:details.add_party')}
            menuChoices={locked ? undefined : partyChoices}
          />
        </div>
        <div className="min-w-0 xl:pl-32 flex flex-col gap-24">
          <ErrandTypeField disabled={locked} />
          <DescriptionField disabled={locked} />
          <PlaceSection facilities={facilities} locked={locked} />
        </div>
      </div>
    </CollapsibleErrandCard>
  );
};

export default ErrandDetails;
