'use client';

import { canShowOnMap } from '@components/property-map';
import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { Map, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import ItemMenu, { type ItemMenuChoice } from '../shared/item-menu.component';
import { placeCoordinates, placeName } from './place-helpers';

interface PlaceItemProps {
  place: SupportPlace;
  /** Leaves only "Visa karta" in the menu. */
  locked: boolean;
  onShowMap: () => void;
  onRemove: () => void;
}

/** A place is replaced, not changed: removed, and the new one added. So the menu has no "change". */
const PlaceItem = ({ place, locked, onShowMap, onRemove }: PlaceItemProps) => {
  const { t } = useTranslation();
  const { street, propertyDesignation, districtName } = place;
  const coordinates = placeCoordinates(place);
  const choices: ItemMenuChoice[] = [
    ...(canShowOnMap(place) ? [{ label: t('supporterrand:details.show_map'), icon: Map, onSelect: onShowMap }] : []),
    ...(locked ? [] : [{ label: t('supporterrand:details.remove_place'), icon: Trash2, onSelect: onRemove }]),
  ];
  return (
    <li className="flex items-center gap-8">
      <div className="grow min-w-0 flex flex-col gap-4 break-words">
        {street ?
          <span>{street}</span>
        : null}
        {propertyDesignation ?
          <span className="text-small text-dark-secondary">
            {t('supporterrand:details.property', { designation: propertyDesignation })}
          </span>
        : null}
        {districtName ?
          <span className="text-small text-dark-secondary">
            {t('supporterrand:details.district', { name: districtName })}
          </span>
        : null}
        {coordinates ?
          <span className="text-small text-dark-secondary">{coordinates}</span>
        : null}
      </div>
      {choices.length > 0 ?
        <ItemMenu label={t('supporterrand:details.more_choices', { name: placeName(place) })} choices={choices} />
      : null}
    </li>
  );
};

export default PlaceItem;
