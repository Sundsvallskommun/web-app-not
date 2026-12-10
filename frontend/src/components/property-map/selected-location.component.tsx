'use client';

import { Button } from '@sk-web-gui/react';
import { MapPin } from 'lucide-react';
import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { MapLocation } from './origo/origo.types';
import { PROJECTION } from './origo/origo-config';
import type { PropertyRow } from './property-row';

const meters = new Intl.NumberFormat('sv-SE', { maximumFractionDigits: 0 });
const degrees = new Intl.NumberFormat('sv-SE', { minimumFractionDigits: 6, maximumFractionDigits: 6 });

interface SelectedLocationProps {
  location: MapLocation;
  /** The selected property the point lies in, saved with it; null when none. */
  property: PropertyRow | null;
  /** Shows "Lägg till plats" unless `added`; loading until it resolves. */
  onAdd: () => Promise<void>;
  added: boolean;
}

/** The point picked in the map, in the map projection (northing/easting) and WGS 84, and the property it lies in. */
const SelectedLocation = ({
  location: {
    xy: [x, y],
    lat,
    lon,
  },
  property,
  onAdd,
  added,
}: SelectedLocationProps) => {
  const { t } = useTranslation();
  const headingId = useId();
  const [adding, setAdding] = useState(false);

  const add = async () => {
    setAdding(true);
    try {
      await onAdd();
    } finally {
      setAdding(false);
    }
  };

  // One row: heading, then each label next to its value; wraps by pair on narrow screens.
  return (
    <section
      className="flex flex-wrap items-center gap-x-16 gap-y-4 rounded-12 border-1 border-divider bg-background-100 px-16 py-8 text-small"
      aria-labelledby={headingId}
    >
      <span className="flex items-center gap-8">
        <MapPin size={16} className="shrink-0 text-dark-secondary" aria-hidden />
        <h3 id={headingId} className="text-label-medium">
          {t('supporterrand:place.location_heading')}
        </h3>
      </span>
      <dl className="flex flex-wrap items-center gap-x-16 gap-y-4 m-0">
        <div className="flex flex-wrap gap-x-8 [&>*]:whitespace-nowrap">
          <dt className="text-dark-secondary">{PROJECTION.label}</dt>
          <dd className="m-0 tabular-nums">
            N {meters.format(y)}, E {meters.format(x)}
          </dd>
        </div>
        <div className="flex flex-wrap gap-x-8 [&>*]:whitespace-nowrap">
          <dt className="text-dark-secondary">{t('supporterrand:place.location_wgs84')}</dt>
          <dd className="m-0 tabular-nums">
            {degrees.format(lat)}° N, {degrees.format(lon)}° E
          </dd>
        </div>
        {property ?
          <div className="flex flex-wrap gap-x-8 [&>*]:whitespace-nowrap">
            <dt className="text-dark-secondary">{t('supporterrand:place.property_designation')}</dt>
            <dd className="m-0">{property.designation}</dd>
          </div>
        : null}
      </dl>
      <span className="ml-auto">
        {added ?
          <span className="text-dark-secondary">{t('supporterrand:place.location_added')}</span>
        : <Button variant="tertiary" size="sm" loading={adding} disabled={adding} onClick={() => void add()}>
            {t('supporterrand:place.location_add')}
          </Button>
        }
      </span>
    </section>
  );
};

export default SelectedLocation;
