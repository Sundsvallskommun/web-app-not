'use client';

import { Spinner } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import AddButton from '../shared/add-button.component';
import PlaceItem from './place-item.component';
import { FacilitiesState } from './use-facilities';

interface PlaceSectionProps {
  facilities: FacilitiesState;
  locked: boolean;
}

/** "Plats": the facilities (properties) the errand concerns. */
const PlaceSection = ({ facilities, locked }: PlaceSectionProps) => {
  const { t } = useTranslation();

  const content = () => {
    if (facilities.status === 'loading')
      return <Spinner size={3} aria-label={t('supporterrand:details.loading_place')} />;
    if (facilities.status === 'failed')
      return (
        <p role="alert" className="m-0 text-error">
          {t('supporterrand:details.place_failed')}
        </p>
      );
    if (facilities.facilities.length === 0)
      return <p className="m-0 italic text-dark-secondary">{t('supporterrand:details.no_place')}</p>;
    return (
      <ul aria-label={t('supporterrand:details.place')} className="list-none m-0 p-0 flex flex-col gap-12">
        {facilities.facilities.map((facility, index) => (
          <PlaceItem key={index} facility={facility} locked={locked} />
        ))}
      </ul>
    );
  };

  return (
    <section className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-12 min-h-32">
        <h3 className="text-label-medium mb-0">{t('supporterrand:details.place')}</h3>
        {!locked && facilities.status === 'loaded' ?
          <AddButton label={t('supporterrand:details.add_place')} />
        : null}
      </div>
      {content()}
    </section>
  );
};

export default PlaceSection;
