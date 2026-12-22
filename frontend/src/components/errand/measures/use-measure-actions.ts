'use client';

import {
  EnrichedSupportErrand,
  SupportMeasure,
  UpdateSupportMeasureInputStatusEnum,
} from '@data-contracts/backend/data-contracts';
import {
  createSupportMeasure,
  deleteSupportMeasure,
  getSupportMeasures,
  updateSupportMeasure,
} from '@services/supportmanagement/support-measure-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { FileChanges } from '../attachments/use-pending-files';
import { isStoredErrand, StoredErrand } from '../save/stored-errand';
import { ErrandWrite, SaveOutcome, useSaveErrand } from '../save/use-save-errand';
import { changeMeasureFiles, fileFailureMessages, hasFileChanges } from './change-measure-files';
import {
  isDone,
  measureChanges,
  MeasureDraft,
  MeasureKind,
  newMeasureInput,
  StoredMeasure,
  withMeasure,
} from './measure-helpers';

const NO_FILES: FileChanges = { added: [], removedIds: [] };

/** The measure as the errand holds it now, after any write queued before this one, not as a dialog or click saw it. */
const measureNow = (current: StoredErrand, measure: StoredMeasure): StoredMeasure =>
  current.measures?.find((held): held is StoredMeasure => held.id === measure.id) ?? measure;

/**
 * Adds, changes and removes the errand's to-dos, or its actions for the customer. Each write changes the errand's
 * version, so it runs as an errand save does: queued behind the others, against the latest version, and a refusal as
 * stale marks the errand so.
 */
export const useMeasureActions = (kind: MeasureKind = 'todos') => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const { write, saving } = useSaveErrand();

  const run = (job: ErrandWrite, messages: { success?: string; failure: string }): Promise<SaveOutcome> => {
    const errand = useErrandStore.getState().errand;
    if (!isStoredErrand(errand)) {
      toast({ status: 'error', message: messages.failure });
      return Promise.resolve('failed');
    }
    return write(errand, job, messages);
  };

  /** Changes the measure's files, telling the handler of those that failed; a conflict is passed on, so the errand is marked stale. */
  const changeFiles = async (
    errandId: string,
    version: number,
    measureId: string,
    files: FileChanges
  ): Promise<number> => {
    const result = await changeMeasureFiles(errandId, version, measureId, files);
    fileFailureMessages(result, t).forEach((message) => {
      toast({ status: 'error', message });
    });
    return result.version;
  };

  /** The errand after the measure's write, with its files read again when they changed, as only SupportManagement has them. */
  const afterWrite = async (
    current: StoredErrand,
    written: { measure: SupportMeasure; errandVersion: number },
    files: FileChanges
  ): Promise<EnrichedSupportErrand> => {
    if (!written.measure.id || !hasFileChanges(files))
      return withMeasure(current, written.errandVersion, written.measure);
    const version = await changeFiles(current.id, written.errandVersion, written.measure.id, files);
    const measures = await getSupportMeasures(current.id).catch((error: unknown) => {
      console.error('Failed to read the measures again.', error);
      return undefined;
    });
    return measures ? { ...current, version, measures } : withMeasure(current, version, written.measure);
  };

  const add = (draft: MeasureDraft, files: FileChanges = NO_FILES) =>
    run(
      async (current) =>
        afterWrite(
          current,
          await createSupportMeasure(current.id, current.version, newMeasureInput(draft, kind)),
          files
        ),
      { success: t(`supporterrand:${kind}.added`), failure: t(`supporterrand:${kind}.failed`) }
    );

  /** Saves what the handler changed in the dialog; nothing changed saves nothing. */
  const change = (measure: StoredMeasure, draft: MeasureDraft, files: FileChanges = NO_FILES): Promise<SaveOutcome> => {
    const changes = measureChanges(measure, draft);
    const changesFields = Object.keys(changes).length > 0;
    if (!changesFields && !hasFileChanges(files)) return Promise.resolve('saved');
    return run(
      async (current) => {
        const written =
          changesFields ?
            await updateSupportMeasure(current.id, current.version, measure.id, changes)
          : { measure: measureNow(current, measure), errandVersion: current.version };
        return afterWrite(current, written, files);
      },
      { success: t(`supporterrand:${kind}.saved`), failure: t(`supporterrand:${kind}.failed`) }
    );
  };

  /** Ticks the measure off, or back on; said only when it fails. */
  const toggle = (measure: StoredMeasure) =>
    run(
      async (current) => {
        const now = measureNow(current, measure);
        const status =
          isDone(now) ? UpdateSupportMeasureInputStatusEnum.ACTIVE : UpdateSupportMeasureInputStatusEnum.COMPLETED;
        const { measure: saved, errandVersion } = await updateSupportMeasure(current.id, current.version, measure.id, {
          status,
        });
        return withMeasure(current, errandVersion, saved);
      },
      { failure: t('supporterrand:todos.failed') }
    );

  const remove = (measure: StoredMeasure) =>
    run(
      async (current) => {
        const version = await deleteSupportMeasure(current.id, current.version, measure.id);
        return { ...current, version, measures: (current.measures ?? []).filter(({ id }) => id !== measure.id) };
      },
      { success: t(`supporterrand:${kind}.removed`), failure: t(`supporterrand:${kind}.remove_failed`) }
    );

  return { saving, add, change, toggle, remove };
};
