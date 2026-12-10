'use client';

import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { Map, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import ItemMenu from '../shared/item-menu.component';
import { placeCoordinates, placeName } from './place-helpers';

interface PlaceItemProps {
  place: SupportPlace;
  /** Hides the menu. */
  locked: boolean;
  onRemove: () => void;
}

const PlaceItem = ({ place, locked, onRemove }: PlaceItemProps) => {
  const { t } = useTranslation();
  const { street, propertyDesignation, districtName } = place;
  const coordinates = placeCoordinates(place);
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
      {locked ? null : (
        <ItemMenu
          label={t('supporterrand:details.more_choices', { name: placeName(place) })}
          choices={[
            { label: t('supporterrand:details.show_map'), icon: Map },
            { label: t('supporterrand:details.change_place'), icon: Pencil },
            { label: t('supporterrand:details.remove_place'), icon: Trash2, onSelect: onRemove },
          ]}
        />
      )}
    </li>
  );
};

export default PlaceItem;
