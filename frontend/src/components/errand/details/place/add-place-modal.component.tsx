'use client';

import { type MapLocation, PropertyMap, type PropertyRow } from '@components/property-map';
import { PropertyHit, SupportPlace } from '@data-contracts/backend/data-contracts';
import { searchPropertiesByDesignation } from '@services/estateinfo/property-service';
import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { isPlaceAtLocation, isPlaceOfProperty, placeFromLocation, placeFromProperty } from './place-from-property';

interface AddPlaceModalProps {
  /** The errand's places, to tell which properties and points are added already. */
  places: SupportPlace[];
  /** Saves the place to the errand. */
  onAdd: (place: SupportPlace) => Promise<unknown>;
  onClose: () => void;
}

/** Looks the property up for its district. Without the search the place is still added, by its designation alone. */
const searchHits = (property: PropertyRow): Promise<PropertyHit[]> =>
  searchPropertiesByDesignation(property.designation).catch((error: unknown) => {
    console.error('Failed to look up the property.', error);
    return [];
  });

/** Properties, or a point, picked on the map are added to the errand one by one, each saved at once. */
const AddPlaceModal = ({ places, onAdd, onClose }: AddPlaceModalProps) => {
  const { t } = useTranslation();

  const isAdded = (row: PropertyRow) => places.some((place) => isPlaceOfProperty(place, row));
  const isLocationAdded = (location: MapLocation) => places.some((place) => isPlaceAtLocation(place, location));

  const add = async (row: PropertyRow) => {
    await onAdd(placeFromProperty(row, await searchHits(row)));
  };

  const addLocation = async (location: MapLocation, property: PropertyRow | null) => {
    const hits = property ? await searchHits(property) : [];
    await onAdd(placeFromLocation(location, property, hits));
  };

  return (
    <Modal
      show
      onClose={onClose}
      label={t('supporterrand:details.add_place')}
      className="w-[160rem] max-w-[90vw] max-h-[95vh] overflow-y-auto"
    >
      <Modal.Content>
        <PropertyMap
          onAdd={add}
          isAdded={isAdded}
          onAddLocation={addLocation}
          isLocationAdded={isLocationAdded}
          mapClassName="h-[60vh] min-h-[40rem]"
        />
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>
          {t('supporterrand:place.close')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default AddPlaceModal;
