'use client';

import { Button, DatePicker, FormControl, FormLabel, Modal } from '@sk-web-gui/react';
import dayjs from 'dayjs';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { StoredErrand } from '../save/stored-errand';
import { useSaveErrand } from '../save/use-save-errand';
import { parking } from './errand-status-changes';

interface ParkErrandModalProps {
  errand: StoredErrand;
  onClose: () => void;
}

/** How far ahead the park date is set when the dialog opens, as in the prototype. */
const DEFAULT_PARK_DAYS = 14;
const DATE_FORMAT = 'YYYY-MM-DD';

/** Asks until when the errand is parked, then parks it. */
const ParkErrandModal = ({ errand, onClose }: ParkErrandModalProps) => {
  const { t } = useTranslation();
  const { save, saving } = useSaveErrand();
  const earliest = dayjs().add(1, 'day').format(DATE_FORMAT);
  const [until, setUntil] = useState(dayjs().add(DEFAULT_PARK_DAYS, 'day').format(DATE_FORMAT));
  const valid = until >= earliest;

  const onPark = async () => {
    const outcome = await save(errand, parking(until), {
      success: t('supporterrand:park_errand.saved', { until }),
      failure: t('supporterrand:park_errand.failed'),
    });
    if (outcome !== 'failed') onClose();
  };

  return (
    <Modal show onClose={onClose} label={t('supporterrand:park_errand.title')} className="w-[48rem] max-w-full">
      <Modal.Content>
        <FormControl id="park-until" className="w-full" required invalid={!valid}>
          <FormLabel>{t('supporterrand:park_errand.until')}</FormLabel>
          <DatePicker
            type="date"
            min={earliest}
            value={until}
            onChange={(event) => {
              setUntil(event.target.value);
            }}
          />
        </FormControl>
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => void onPark()}
          disabled={!valid}
          loading={saving}
          loadingText={t('common:saving')}
        >
          {t('supporterrand:header.park')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default ParkErrandModal;
