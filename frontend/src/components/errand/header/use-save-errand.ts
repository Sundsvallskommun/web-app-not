'use client';

import { UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import axios from 'axios';
import { useState } from 'react';

import { StoredErrand } from './stored-errand';

interface SaveMessages {
  success: string;
  failure: string;
}

/**
 * - `saved`: the errand is saved and held as saved.
 * - `conflict`: someone else changed the errand since it was read; it is marked stale, so the view
 *   asks the handler to read it again. A dialog should close and leave that to the view.
 * - `failed`: anything else; the handler has been told and may try again.
 */
type SaveOutcome = 'saved' | 'conflict' | 'failed';

/** HTTP statuses that mean the errand changed under the handler. */
const CONFLICT_STATUSES = new Set([409, 412]);

/** Saves changes to an errand against the version it was read at, and says how it went. */
export const useSaveErrand = () => {
  const toast = useSnackbar();
  const setErrand = useErrandStore((store) => store.setErrand);
  const markStale = useErrandStore((store) => store.markStale);
  const [saving, setSaving] = useState(false);

  const save = async (
    errand: StoredErrand,
    changes: UpdateSupportErrandDto,
    messages: SaveMessages
  ): Promise<SaveOutcome> => {
    setSaving(true);
    try {
      setErrand(await updateSupportErrand(errand.id, errand.version, changes));
      toast({ status: 'success', message: messages.success });
      return 'saved';
    } catch (error) {
      if (axios.isAxiosError(error) && CONFLICT_STATUSES.has(error.response?.status ?? 0)) {
        markStale();
        return 'conflict';
      }
      toast({ status: 'error', message: messages.failure });
      return 'failed';
    } finally {
      setSaving(false);
    }
  };

  return { save, saving };
};
