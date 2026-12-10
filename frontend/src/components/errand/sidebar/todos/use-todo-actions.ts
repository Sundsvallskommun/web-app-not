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
  removeSupportMeasureAttachment,
  updateSupportMeasure,
  uploadSupportMeasureAttachment,
} from '@services/supportmanagement/support-measure-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useTranslation } from 'react-i18next';

import { isStoredErrand, StoredErrand } from '../../save/stored-errand';
import { ErrandWrite, isConflict, SaveOutcome, useSaveErrand } from '../../save/use-save-errand';
import { isDone, MeasureKind, newTodoInput, StoredTodo, todoChanges, TodoDraft, withMeasure } from './todo-helpers';

/** Files to add to a to-do, and ids of files to take off it. */
export interface TodoFiles {
  added: File[];
  removedIds: string[];
}

const NO_FILES: TodoFiles = { added: [], removedIds: [] };

/** The to-do as the errand holds it now, after any write queued before this one, not as a dialog or click saw it. */
const todoNow = (current: StoredErrand, todo: StoredTodo): StoredTodo =>
  current.measures?.find((measure): measure is StoredTodo => measure.id === todo.id) ?? todo;

/**
 * Adds, changes and removes the errand's to-dos, or its actions for the customer. Each write changes the errand's
 * version, so it runs as an errand save does: queued behind the others, against the latest version, and a refusal as
 * stale marks the errand so.
 */
export const useTodoActions = (kind: MeasureKind = 'todos') => {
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

  /**
   * Adds and removes the to-do's files one at a time, each against the version the last one left. A file that fails is
   * told about and the rest go on, so the version kept is always the errand's latest. Resolves to that version. A
   * conflict stops it and is passed on, so the errand is marked stale.
   */
  const changeFiles = async (errandId: string, version: number, todoId: string, files: TodoFiles): Promise<number> => {
    let latest = version;
    const failedUploads: string[] = [];
    for (const file of files.added) {
      try {
        latest = await uploadSupportMeasureAttachment(errandId, latest, todoId, file);
      } catch (error) {
        if (isConflict(error)) throw error;
        console.error('Failed to upload the attachment of the to-do.', error);
        failedUploads.push(file.name);
      }
    }
    let removalFailed = false;
    for (const attachmentId of files.removedIds) {
      try {
        latest = await removeSupportMeasureAttachment(errandId, latest, todoId, attachmentId);
      } catch (error) {
        if (isConflict(error)) throw error;
        console.error('Failed to remove the attachment of the to-do.', error);
        removalFailed = true;
      }
    }
    if (failedUploads.length > 0)
      toast({
        status: 'error',
        message: t('supporterrand:attachments.upload_failed', { count: failedUploads.length, name: failedUploads[0] }),
      });
    if (removalFailed) toast({ status: 'error', message: t('supporterrand:attachments.remove_failed') });
    return latest;
  };

  /** The errand after the to-do's write, with its files read again when they changed, as only SupportManagement has them. */
  const afterWrite = async (
    current: StoredErrand,
    written: { measure: SupportMeasure; errandVersion: number },
    files: TodoFiles
  ): Promise<EnrichedSupportErrand> => {
    if (!written.measure.id || (files.added.length === 0 && files.removedIds.length === 0))
      return withMeasure(current, written.errandVersion, written.measure);
    const version = await changeFiles(current.id, written.errandVersion, written.measure.id, files);
    const measures = await getSupportMeasures(current.id).catch((error: unknown) => {
      console.error('Failed to read the to-dos again.', error);
      return undefined;
    });
    return measures ? { ...current, version, measures } : withMeasure(current, version, written.measure);
  };

  const add = (draft: TodoDraft, files: TodoFiles = NO_FILES) =>
    run(
      async (current) =>
        afterWrite(current, await createSupportMeasure(current.id, current.version, newTodoInput(draft, kind)), files),
      { success: t(`supporterrand:${kind}.added`), failure: t(`supporterrand:${kind}.failed`) }
    );

  /** Saves what the handler changed in the dialog; nothing changed saves nothing. */
  const change = (todo: StoredTodo, draft: TodoDraft, files: TodoFiles = NO_FILES): Promise<SaveOutcome> => {
    const changes = todoChanges(todo, draft);
    const changesFields = Object.keys(changes).length > 0;
    if (!changesFields && files.added.length === 0 && files.removedIds.length === 0) return Promise.resolve('saved');
    return run(
      async (current) => {
        const written =
          changesFields ?
            await updateSupportMeasure(current.id, current.version, todo.id, changes)
          : { measure: todoNow(current, todo), errandVersion: current.version };
        return afterWrite(current, written, files);
      },
      { success: t(`supporterrand:${kind}.saved`), failure: t(`supporterrand:${kind}.failed`) }
    );
  };

  /** Ticks the to-do off, or back on; said only when it fails. */
  const toggle = (todo: StoredTodo) =>
    run(
      async (current) => {
        const now = todoNow(current, todo);
        const status =
          isDone(now) ? UpdateSupportMeasureInputStatusEnum.ACTIVE : UpdateSupportMeasureInputStatusEnum.COMPLETED;
        const { measure, errandVersion } = await updateSupportMeasure(current.id, current.version, todo.id, { status });
        return withMeasure(current, errandVersion, measure);
      },
      { failure: t('supporterrand:todos.failed') }
    );

  const remove = (todo: StoredTodo) =>
    run(
      async (current) => {
        const version = await deleteSupportMeasure(current.id, current.version, todo.id);
        return { ...current, version, measures: (current.measures ?? []).filter(({ id }) => id !== todo.id) };
      },
      { success: t(`supporterrand:${kind}.removed`), failure: t(`supporterrand:${kind}.remove_failed`) }
    );

  return { saving, add, change, toggle, remove };
};
