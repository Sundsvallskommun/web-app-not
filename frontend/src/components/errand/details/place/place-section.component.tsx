'use client';

import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

import AddButton from '../shared/add-button.component';
import PlaceItem from './place-item.component';

interface PlaceSectionProps {
  places: SupportPlace[];
  locked: boolean;
}

/** "Plats": the places the errand concerns. */
const PlaceSection = ({ places, locked }: PlaceSectionProps) => {
  const { t } = useTranslation();

  return (
    <section className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-12 min-h-32">
        <h3 className="text-label-medium mb-0">{t('supporterrand:details.place')}</h3>
        {locked ? null : <AddButton label={t('supporterrand:details.add_place')} />}
      </div>
      {places.length === 0 ?
        <p className="m-0 italic text-dark-secondary">{t('supporterrand:details.no_place')}</p>
      : <ul aria-label={t('supporterrand:details.place')} className="list-none m-0 p-0 flex flex-col gap-12">
          {places.map((place, index) => (
            <PlaceItem key={index} place={place} locked={locked} />
          ))}
        </ul>
      }
    </section>
  );
};

export default PlaceSection;
