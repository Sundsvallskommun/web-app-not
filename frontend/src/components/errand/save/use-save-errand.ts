'use client';

import { EnrichedSupportErrand, UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import axios from 'axios';
import { useState } from 'react';

import { enqueueSave } from './save-queue';
import { isStoredErrand, StoredErrand } from './stored-errand';

interface SaveMessages {
  /** Left out for a save the handler did not ask for, such as an autosave: it shows in the header instead. */
  success?: string;
  failure: string;
}

/**
 * - `saved`: the errand is saved and held as saved.
 * - `conflict`: someone else changed the errand since it was read; it is marked stale, so the view
 *   asks the handler to read it again. A dialog should close and leave that to the view.
 * - `failed`: anything else; the handler has been told and may try again.
 */
export type SaveOutcome = 'saved' | 'conflict' | 'failed';

/**
 * A write to the errand, against the version it is given. It answers with the errand as saved, and is refused with
 * 409 or 412 when the errand has changed since that version.
 */
type ErrandWrite = (errand: StoredErrand) => Promise<EnrichedSupportErrand>;

/** HTTP statuses that mean the errand changed under the handler. */
const CONFLICT_STATUSES = new Set([409, 412]);

/**
 * The errand to save against: the one held now, when it is the same errand. Every save bumps the version, so a save
 * queued behind another must use the version that one left, not the one its caller read.
 */
const latestVersionOf = (errand: StoredErrand): StoredErrand => {
  const held = useErrandStore.getState().errand;
  return isStoredErrand(held) && held.id === errand.id ? held : errand;
};

const isOpen = (errand: StoredErrand): boolean => useErrandStore.getState().errand?.id === errand.id;

/** Saves changes to an errand against the version it was read at, one save at a time, and says how it went. */
export const useSaveErrand = () => {
  const toast = useSnackbar();
  const [saving, setSaving] = useState(false);

  const send = async (errand: StoredErrand, write: ErrandWrite, messages: SaveMessages): Promise<SaveOutcome> => {
    const { setErrand, markStale, stale } = useErrandStore.getState();
    // A save queued behind one that was refused would be refused too.
    if (stale) return 'conflict';
    try {
      const saved = await write(latestVersionOf(errand));
      if (isOpen(errand)) setErrand(saved);
      if (messages.success) toast({ status: 'success', message: messages.success });
      return 'saved';
    } catch (error) {
      if (axios.isAxiosError(error) && CONFLICT_STATUSES.has(error.response?.status ?? 0)) {
        if (isOpen(errand)) markStale();
        return 'conflict';
      }
      toast({ status: 'error', message: messages.failure });
      return 'failed';
    }
  };

  /** Runs a write of the errand, such as its places, the way `save` runs an update. */
  const saveWith = async (errand: StoredErrand, write: ErrandWrite, messages: SaveMessages): Promise<SaveOutcome> => {
    const { beginSave, endSave } = useErrandStore.getState();
    setSaving(true);
    // Counted from the moment it is queued, so the header and the Save button know a save is on its way.
    beginSave();
    let outcome: SaveOutcome = 'failed';
    try {
      outcome = await enqueueSave(() => send(errand, write, messages));
      return outcome;
    } finally {
      endSave(outcome === 'failed');
      setSaving(false);
    }
  };

  const save = (errand: StoredErrand, changes: UpdateSupportErrandDto, messages: SaveMessages): Promise<SaveOutcome> =>
    saveWith(errand, (current) => updateSupportErrand(current.id, current.version, changes), messages);

  return { save, saveWith, saving };
};
