'use client';

import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { useFeatureFlagStore } from '@stores/feature-flag-store';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { SaveOutcome } from '../../save/use-save-errand';
import RemoveModal from '../../shared/remove-modal.component';
import AddButton from '../shared/add-button.component';
import AddPlaceModal from './add-place-modal.component';
import { placeName } from './place-helpers';
import PlaceItem from './place-item.component';
import ShowPlaceModal from './show-place-modal.component';
import { usePlaceList } from './use-place-list';

interface PlaceSectionProps {
  places: SupportPlace[];
  /** Shows the places without letting them be added or removed; they can still be shown on the map. */
  locked: boolean;
}

type Dialog = { action: 'add' } | { action: 'map' | 'remove'; place: SupportPlace };

/** "Plats": the places the errand concerns. */
const PlaceSection = ({ places, locked }: PlaceSectionProps) => {
  const { t } = useTranslation();
  const flags = useFeatureFlagStore((state) => state.flags);
  const mapEnabled = flags.useMap;
  const list = usePlaceList();
  const [dialog, setDialog] = useState<Dialog>();
  const close = () => {
    setDialog(undefined);
  };
  /** Closes the dialog once the change is saved, or turned out to be outdated; after a failure the handler may retry. */
  const closeUnlessFailed = async (saving: Promise<SaveOutcome>) => {
    if ((await saving) !== 'failed') close();
  };
  const nameOf = (place: SupportPlace) => placeName(place) ?? '';

  return (
    <section className="flex flex-col gap-8">
      <div className="flex items-center justify-between gap-12 min-h-32">
        <h3 className="text-label-medium mb-0">{t('supporterrand:details.place')}</h3>
        {locked ? null : (
          <AddButton
            label={t('supporterrand:details.add_place')}
            onClick={() => {
              if (mapEnabled) {
                setDialog({ action: 'add' });
              }
            }}
          />
        )}
      </div>
      {places.length === 0 ?
        <p className="m-0 italic text-dark-secondary">{t('supporterrand:details.no_place')}</p>
      : <ul aria-label={t('supporterrand:details.place')} className="list-none m-0 p-0 flex flex-col gap-12">
          {places.map((place, index) => (
            <PlaceItem
              key={index}
              place={place}
              locked={locked}
              onShowMap={() => {
                if (mapEnabled) {
                  setDialog({ action: 'map', place });
                }
              }}
              onRemove={() => {
                setDialog({ action: 'remove', place });
              }}
            />
          ))}
        </ul>
      }
      {dialog?.action === 'add' ?
        <AddPlaceModal places={places} onAdd={list.add} onClose={close} />
      : null}
      {dialog?.action === 'map' ?
        <ShowPlaceModal place={dialog.place} onClose={close} />
      : null}
      {dialog?.action === 'remove' ?
        <RemoveModal
          title={t('supporterrand:place.remove_title', { name: nameOf(dialog.place) })}
          question={t('supporterrand:place.remove_question', { name: nameOf(dialog.place) })}
          removeLabel={t('supporterrand:place.remove')}
          saving={list.saving}
          onRemove={() => void closeUnlessFailed(list.remove(dialog.place))}
          onClose={close}
        />
      : null}
    </section>
  );
};

export default PlaceSection;
