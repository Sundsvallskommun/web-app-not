'use client';

import { useState } from 'react';

import type { SelectedFeature } from './origo/map-selection';
import type { MapLocation } from './origo/origo.types';
import OrigoMap from './origo/origo-map.component';
import { useOrigoMap } from './origo/use-origo-map';
import PlaceSearch from './place-search.component';
import { type PropertyRow, toPropertyRow } from './property-row';
import PropertyTable from './property-table.component';
import SelectedLocation from './selected-location.component';

interface PropertyMapProps {
  /** Shows "Lägg till" on properties that `isAdded` doesn't report as added. Omit to hide it. */
  onAdd?: (row: PropertyRow) => Promise<void>;
  isAdded?: (row: PropertyRow) => boolean;
  /** Adds the point picked in the map, with the selected property it lies in (null when none). */
  onAddLocation: (location: MapLocation, property: PropertyRow | null) => Promise<void>;
  isLocationAdded: (location: MapLocation) => boolean;
  /** Size of the map box; the map has no height of its own. */
  mapClassName: string;
}

/** A map for picking a point or properties, with the picked point and a table of the selected properties. */
const PropertyMap = ({ onAdd, isAdded, onAddLocation, isLocationAdded, mapClassName }: PropertyMapProps) => {
  const [location, setLocation] = useState<MapLocation | null>(null);
  const [selectedFeatures, setSelectedFeatures] = useState<SelectedFeature[]>([]);
  const [highlightedId, setHighlightedId] = useState<string | null>(null);

  // A row that disappears with a new selection never reports leaving, so the highlight goes with it.
  const changeSelection = (features: SelectedFeature[]) => {
    setSelectedFeatures(features);
    setHighlightedId(null);
  };

  const map = useOrigoMap({
    onLocationChange: setLocation,
    onSelectionChange: changeSelection,
    highlightedId,
    onHoverChange: setHighlightedId,
  });

  const propertyAt = ({ xy }: MapLocation) => {
    const id = map.selectedIdAt(xy);
    const feature = selectedFeatures.find((selected) => selected.id === id);
    return feature ? toPropertyRow(feature) : null;
  };
  const locationProperty = location ? propertyAt(location) : null;

  return (
    <div className="flex flex-col gap-16">
      <OrigoMap
        map={map}
        className={mapClassName}
        overlay={
          <PlaceSearch
            onPick={(hit) => {
              void map.goToSearchHit(hit);
            }}
          />
        }
      />
      {location ?
        <SelectedLocation
          location={location}
          property={locationProperty}
          onAdd={() => onAddLocation(location, locationProperty)}
          added={isLocationAdded(location)}
        />
      : null}
      <PropertyTable
        features={selectedFeatures}
        highlightedId={highlightedId}
        onHighlight={setHighlightedId}
        onAdd={onAdd}
        isAdded={isAdded}
      />
    </div>
  );
};

export default PropertyMap;
