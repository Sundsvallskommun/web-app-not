'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { getSupportAttachments } from '@services/supportmanagement/support-attachment-service';
import { useCallback, useEffect, useState } from 'react';

import { newestFirst } from './attachment-helpers';

export type AttachmentsState =
  { status: 'loading' } | { status: 'failed' } | { status: 'loaded'; attachments: SupportErrandAttachment[] };

const initialState = (errandId?: string): AttachmentsState =>
  errandId ? { status: 'loading' } : { status: 'loaded', attachments: [] };

/**
 * The errand's attachments, newest first. They have an endpoint of their own and do not change the errand's version,
 * so they are kept here rather than in the errand. A new errand, without id, has none. The list is read again when
 * `linkedFiles` changes: files added to or taken off the errand's measures or notes through their own endpoints.
 */
export const useAttachments = (errandId?: string, linkedFiles?: string) => {
  const [state, setState] = useState<AttachmentsState>(() => initialState(errandId));
  // Bumped to read the list again after a change; the list on show stays until the new one arrives.
  const [readCount, setReadCount] = useState(0);

  useEffect(() => {
    setState(initialState(errandId));
  }, [errandId]);

  useEffect(() => {
    if (!errandId) return;

    let cancelled = false;
    getSupportAttachments(errandId)
      .then((attachments) => {
        if (!cancelled) setState({ status: 'loaded', attachments: newestFirst(attachments) });
      })
      .catch((error: unknown) => {
        console.error('Failed to fetch the attachments of the errand.', error);
        if (!cancelled) setState({ status: 'failed' });
      });
    return () => {
      cancelled = true;
    };
  }, [errandId, readCount, linkedFiles]);

  const reload = useCallback(() => {
    setReadCount((count) => count + 1);
  }, []);

  return { state, reload };
};
