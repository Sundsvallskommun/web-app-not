'use client';

import { SupportPlace } from '@data-contracts/backend/data-contracts';
import { saveSupportPlaces } from '@services/supportmanagement/support-place-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { isStoredErrand } from '../../save/stored-errand';
import { SaveOutcome, useSaveErrand } from '../../save/use-save-errand';

/** The place as it is saved, so two reads of the same place compare equal. */
const savedForm = ({ propertyDesignation, street, districtName, lat, lon }: SupportPlace) =>
  JSON.stringify([propertyDesignation, street, districtName, lat, lon]);

/** Where the list holds this place, matched by what is saved of it: places have no id. */
const indexOf = (places: SupportPlace[], place: SupportPlace) => {
  const wanted = savedForm(place);
  return places.findIndex((current) => savedForm(current) === wanted);
};

/**
 * Adds and removes the errand's places and saves the list at once. Each change is made when its save runs, on the list
 * the errand holds by then, so adding several properties in a row never loses one of them. A place that has changed
 * since it was shown is left alone.
 */
export const usePlaceList = () => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const { saveWith, saving } = useSaveErrand();

  const change = (changeList: (places: SupportPlace[]) => SupportPlace[]): Promise<SaveOutcome> => {
    const errand = useErrandStore.getState().errand;
    const failure = t('supporterrand:save_errand.failed');
    if (!isStoredErrand(errand)) {
      toast({ status: 'error', message: failure });
      return Promise.resolve('failed');
    }
    return saveWith(
      errand,
      (current) => saveSupportPlaces(current.id, current.version, changeList(current.places ?? [])),
      { failure }
    );
  };

  return {
    saving,
    add: (place: SupportPlace) => change((places) => [...places, place]),
    remove: (shown: SupportPlace): Promise<SaveOutcome> => {
      if (indexOf(useErrandStore.getState().errand?.places ?? [], shown) < 0) {
        toast({ status: 'error', message: t('supporterrand:place.changed_meanwhile') });
        return Promise.resolve('conflict');
      }
      return change((places) => {
        const index = indexOf(places, shown);
        return index < 0 ? places : places.toSpliced(index, 1);
      });
    },
  };
};
