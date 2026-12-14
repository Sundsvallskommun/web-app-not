'use client';

import { Button } from '@sk-web-gui/react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import type { OrigoMapHandle } from './use-origo-map';

interface OrigoMapProps {
  /** The map from `useOrigoMap`, called by the component that owns it. */
  map: OrigoMapHandle;
  /** Size of the map box; the map has no height of its own. */
  className: string;
  /**
   * Shown on top of the map, at the top left beside Origo's zoom and selection buttons. Outside the element Origo
   * renders into, so clicks and drags on it never reach the map.
   */
  overlay?: ReactNode;
}

/** Shows a map built by `useOrigoMap`: renders the element the map is built in. */
const OrigoMap = ({ map, className, overlay }: OrigoMapProps) => {
  const { t } = useTranslation();
  const { targetId, targetRef, loading, hasUserPosition, outsideMunicipality, goToUserPosition } = map;

  return (
    <div>
      <div className={`relative w-full overflow-hidden rounded-lg ${className}`}>
        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-background-200">
            <p className="text-dark-secondary">{t('supporterrand:place.loading')}</p>
          </div>
        )}
        {/* Origo fills this element itself; React never renders anything into it. */}
        <div ref={targetRef} id={targetId} className="origo-map h-full w-full" />
        {/* Clear of Origo's buttons on the left (64px) and of the legend, which opens from the bottom right. */}
        {overlay && !loading ?
          <div className="absolute left-64 right-16 top-16 z-10 max-w-[36rem]">{overlay}</div>
        : null}
      </div>

      <div aria-live="polite">
        {outsideMunicipality && (
          <p
            role="alert"
            className="rounded-lg border border-error bg-error-background-200 text-error px-12 py-8 text-small"
          >
            {t('supporterrand:place.error_outside_municipality')}
          </p>
        )}
      </div>

      {hasUserPosition && (
        <div className="flex flex-wrap items-center gap-12">
          <Button variant="tertiary" size="sm" onClick={goToUserPosition}>
            {t('supporterrand:place.use_my_position')}
          </Button>
        </div>
      )}
    </div>
  );
};

export default OrigoMap;
