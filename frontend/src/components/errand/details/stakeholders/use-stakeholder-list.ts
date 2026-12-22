'use client';

import { useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { isStoredErrand } from '../../save/stored-errand';
import { SaveOutcome, useSaveErrand } from '../../save/use-save-errand';
import { EditableStakeholder, toStakeholderInput } from './stakeholder-input';

const savedForm = (stakeholder: EditableStakeholder) => JSON.stringify(toStakeholderInput(stakeholder));

/**
 * Where the list holds this stakeholder, matched by what is saved of it. Stakeholders have no id, and SupportManagement
 * returns the list in an order of its own, so neither an id nor a position finds one.
 */
const indexOf = (list: EditableStakeholder[], stakeholder: EditableStakeholder) => {
  const wanted = savedForm(stakeholder);
  return list.findIndex((current) => savedForm(current) === wanted);
};

/**
 * Adds, replaces and removes the errand's stakeholders and saves the list at once, changing the latest list the errand
 * holds rather than the form's. A stakeholder that has changed since it was shown is left alone.
 */
export const useStakeholderList = () => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const { save, saving } = useSaveErrand();

  const saveList = (list: EditableStakeholder[]): Promise<SaveOutcome> => {
    const errand = useErrandStore.getState().errand;
    const failure = t('supporterrand:save_errand.failed');
    if (!isStoredErrand(errand)) {
      toast({ status: 'error', message: failure });
      return Promise.resolve('failed');
    }
    return save(errand, { stakeholders: list.map(toStakeholderInput) }, { failure });
  };

  const change = (
    shown: EditableStakeholder,
    changeAt: (list: EditableStakeholder[], index: number) => EditableStakeholder[]
  ): Promise<SaveOutcome> => {
    const list: EditableStakeholder[] = useErrandStore.getState().errand?.stakeholders ?? [];
    const index = indexOf(list, shown);
    if (index < 0) {
      toast({ status: 'error', message: t('supporterrand:stakeholder.changed_meanwhile') });
      return Promise.resolve('conflict');
    }
    return saveList(changeAt(list, index));
  };

  return {
    saving,
    add: (stakeholder: EditableStakeholder) =>
      saveList([...(useErrandStore.getState().errand?.stakeholders ?? []), stakeholder]),
    replace: (shown: EditableStakeholder, stakeholder: EditableStakeholder) =>
      change(shown, (list, index) => list.with(index, stakeholder)),
    remove: (shown: EditableStakeholder) => change(shown, (list, index) => list.toSpliced(index, 1)),
  };
};
