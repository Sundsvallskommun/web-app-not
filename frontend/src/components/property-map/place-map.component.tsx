'use client';

import { Spinner } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import type { ShownPlace } from './origo/origo.types';
import OrigoMap from './origo/origo-map.component';
import { useOrigoMap } from './origo/use-origo-map';

interface PlaceMapProps {
  place: ShownPlace;
  /** Size of the map box; the map has no height of its own. */
  className: string;
}

/** A map to look at a place on: its property outlined, its point marked. Nothing in it can be picked. */
const PlaceMap = ({ place, className }: PlaceMapProps) => {
  const { t } = useTranslation();
  const map = useOrigoMap({ viewOnly: true, shownPlace: place });

  return (
    <div className="flex flex-col gap-8">
      <OrigoMap
        map={map}
        className={className}
        overlay={
          map.propertyLookup === 'loading' ?
            // Set off from the map like the map's own buttons.
            <div
              role="status"
              className="inline-flex items-center gap-8 rounded-lg bg-background-content px-12 py-6 text-small shadow-lg"
            >
              <Spinner size={2} aria-hidden />
              {t('supporterrand:place.property_loading')}
            </div>
          : null
        }
      />
      <p
        role="status"
        className={`m-0 text-small text-dark-secondary ${map.propertyLookup === 'missing' ? '' : 'sr-only'}`}
      >
        {map.propertyLookup === 'missing' ?
          t('supporterrand:place.property_not_found', { designation: place.propertyDesignation })
        : null}
      </p>
    </div>
  );
};

export default PlaceMap;
