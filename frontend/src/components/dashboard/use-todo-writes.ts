'use client';

import { FileChanges } from '@components/errand/attachments/use-pending-files';
import {
  changeMeasureFiles,
  fileFailureMessages,
  hasFileChanges,
} from '@components/errand/measures/change-measure-files';
import { measureChanges, MeasureDraft, StoredMeasure } from '@components/errand/measures/measure-helpers';
import { isConflict } from '@components/errand/save/use-save-errand';
import { SupportTodo, UpdateSupportMeasureInputStatusEnum } from '@data-contracts/backend/data-contracts';
import { deleteSupportMeasure, updateSupportMeasure } from '@services/supportmanagement/support-measure-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

/** A write's outcome: done, or not, with the dialog then kept open. */
type WriteOutcome = 'done' | 'failed';

interface TodoWriteListeners {
  /** A write went through and the errand is at this version now. */
  onVersion: (errandId: string, errandVersion: number) => void;
  /** After every write, whatever came of it. */
  onWritten: () => void;
}

/**
 * Completes, changes and removes the handler's to-dos from Mitt arbete, each against its errand's version. A write
 * passes the errand's new version on (`onVersion`), as the errand's other to-dos share it, and the list is then read
 * again (`onWritten`), so a to-do changed elsewhere meanwhile shows as it is.
 */
export const useTodoWrites = ({ onVersion, onWritten }: TodoWriteListeners) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const [saving, setSaving] = useState(false);

  const run = async (
    todo: SupportTodo,
    job: (setVersion: (errandVersion: number) => void) => Promise<void>,
    messages: { success: string; failure: string }
  ): Promise<WriteOutcome> => {
    setSaving(true);
    try {
      await job((errandVersion) => {
        onVersion(todo.errandId, errandVersion);
      });
      toast({ status: 'success', message: messages.success });
      return 'done';
    } catch (error) {
      console.error('Failed to write the to-do.', error);
      // The list is read again below, so the next try is against the errand as it is now.
      toast({
        status: 'error',
        message: isConflict(error) ? t('dashboard:todos.changed_meanwhile') : messages.failure,
      });
      return isConflict(error) ? 'done' : 'failed';
    } finally {
      setSaving(false);
      onWritten();
    }
  };

  const complete = (todo: SupportTodo, measure: StoredMeasure) => {
    const title = measure.title ?? '';
    return run(
      todo,
      async (setVersion) => {
        const { errandVersion } = await updateSupportMeasure(todo.errandId, todo.errandVersion, measure.id, {
          status: UpdateSupportMeasureInputStatusEnum.COMPLETED,
        });
        setVersion(errandVersion);
      },
      { success: t('dashboard:todos.completed', { title }), failure: t('dashboard:todos.complete_failed', { title }) }
    );
  };

  /** Saves what the handler changed in the dialog, the files after the fields. */
  const change = (todo: SupportTodo, measure: StoredMeasure, draft: MeasureDraft, files: FileChanges) =>
    run(
      todo,
      async (setVersion) => {
        const changes = measureChanges(measure, draft);
        let version = todo.errandVersion;
        if (Object.keys(changes).length > 0) {
          ({ errandVersion: version } = await updateSupportMeasure(todo.errandId, version, measure.id, changes));
          setVersion(version);
        }
        if (hasFileChanges(files)) {
          const result = await changeMeasureFiles(todo.errandId, version, measure.id, files);
          setVersion(result.version);
          fileFailureMessages(result, t).forEach((message) => {
            toast({ status: 'error', message });
          });
        }
      },
      { success: t('supporterrand:todos.saved'), failure: t('supporterrand:todos.failed') }
    );

  const remove = (todo: SupportTodo, measure: StoredMeasure) =>
    run(
      todo,
      async (setVersion) => {
        setVersion(await deleteSupportMeasure(todo.errandId, todo.errandVersion, measure.id));
      },
      { success: t('supporterrand:todos.removed'), failure: t('supporterrand:todos.remove_failed') }
    );

  return { saving, complete, change, remove };
};
