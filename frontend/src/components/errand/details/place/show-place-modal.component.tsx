'use client';

import { PlaceMap } from '@components/property-map';
import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { Button, Modal } from '@sk-web-gui/react';
import { useTranslation } from 'react-i18next';

import { placeName } from './place-helpers';

interface ShowPlaceModalProps {
  place: SupportPlace;
  onClose: () => void;
}

/** "Visa karta": the place on a map, to look at. */
const ShowPlaceModal = ({ place, onClose }: ShowPlaceModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal
      show
      onClose={onClose}
      label={t('supporterrand:place.map_title', { name: placeName(place) })}
      className="w-[160rem] max-w-[90vw] max-h-[95vh] overflow-y-auto"
    >
      <Modal.Content>
        <PlaceMap place={place} className="h-[60vh] min-h-[40rem]" />
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose}>
          {t('supporterrand:place.close')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ShowPlaceModal;
