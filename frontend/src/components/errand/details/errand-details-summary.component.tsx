'use client';

import { EnrichedSupportStakeholder } from '@data-contracts/backend/data-contracts';
import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { facilityName } from './place/facility-helpers';
import { FacilitiesState } from './place/use-facilities';
import { isPrimary, stakeholderName } from './stakeholders/stakeholder-helpers';

/** What the collapsed "Uppgifter" shows. */
const ErrandDetailsSummary = ({ facilities }: { facilities: FacilitiesState }) => {
  const { t } = useTranslation();
  const stakeholders = useErrandStore((store) => store.errand?.stakeholders) ?? [];
  const nameOf = (stakeholder: EnrichedSupportStakeholder) =>
    stakeholderName(stakeholder) || t('supporterrand:details.unnamed_stakeholder');
  const owners = stakeholders.filter(isPrimary).map(nameOf).join(', ');
  const others = stakeholders.filter((stakeholder) => !isPrimary(stakeholder)).map(nameOf);
  const places = facilities.status === 'loaded' ? facilities.facilities.map(facilityName) : [];

  return (
    <dl className="m-0 mt-12 flex flex-wrap gap-x-32 gap-y-8 text-dark-primary">
      <div className="flex gap-8 items-baseline">
        <dt className="text-small text-dark-secondary">{t('supporterrand:details.owners')}</dt>
        <dd className="m-0">{owners || t('supporterrand:details.no_owners')}</dd>
      </div>
      <div className="flex gap-8 items-baseline">
        <dt className="text-small text-dark-secondary">{t('supporterrand:details.other_parties')}</dt>
        <dd className="m-0">
          {others[0] ?? t('supporterrand:details.no_other_parties')}
          {others.length > 1 ? ` + ${others.length - 1}` : ''}
        </dd>
      </div>
      {facilities.status === 'loaded' ?
        <div className="flex gap-8 items-baseline">
          <dt className="text-small text-dark-secondary">{t('supporterrand:details.place')}</dt>
          <dd className="m-0">
            {places[0] ?? t('supporterrand:details.no_place')}
            {places.length > 1 ? ` + ${places.length - 1}` : ''}
          </dd>
        </div>
      : null}
    </dl>
  );
};

export default ErrandDetailsSummary;
