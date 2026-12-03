'use client';

import { UpdateSupportErrandDto } from '@data-contracts/backend/data-contracts';
import { updateSupportErrand } from '@services/supportmanagement/support-errand-service';
import { useSnackbar } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { useState } from 'react';

interface SaveMessages {
  success: string;
  failure: string;
}

/**
 * Saves changes to the errand in the store, keeps the errand as saved and says how it went.
 * `save` resolves to whether it was saved.
 */
export const useSaveErrand = () => {
  const toast = useSnackbar();
  const setErrand = useErrandStore((store) => store.setErrand);
  const [saving, setSaving] = useState(false);

  const save = async (errandId: string, changes: UpdateSupportErrandDto, messages: SaveMessages) => {
    setSaving(true);
    try {
      setErrand(await updateSupportErrand(errandId, changes));
      toast({ status: 'success', message: messages.success });
      return true;
    } catch {
      toast({ status: 'error', message: messages.failure });
      return false;
    } finally {
      setSaving(false);
    }
  };

  return { save, saving };
};
