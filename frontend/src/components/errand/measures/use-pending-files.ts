'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { fileProblem, MAX_ATTACHMENT_MEGABYTES } from '../attachments/attachment-helpers';
import { PendingMeasureFile } from './measure-files-field.component';
import { MeasureFiles } from './use-measure-actions';

/** The files picked and taken off in a dialog, until it is saved: what the files field shows and what is sent. */
export const usePendingFiles = (attachments: SupportErrandAttachment[] = []) => {
  const { t } = useTranslation();
  const [added, setAdded] = useState<PendingMeasureFile[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const nextKey = useRef(0);

  const onFiles = (picked: File[]) => {
    const accepted: PendingMeasureFile[] = [];
    const problems: string[] = [];
    for (const file of picked) {
      const problem = fileProblem(file);
      if (problem)
        problems.push(
          t(`supporterrand:attachments.rejected.${problem}`, { name: file.name, max: MAX_ATTACHMENT_MEGABYTES })
        );
      else accepted.push({ key: String(nextKey.current++), file });
    }
    setRejected(problems);
    setAdded((current) => [...current, ...accepted]);
  };

  const files: MeasureFiles = { added: added.map(({ file }) => file), removedIds };

  return {
    fieldProps: {
      kept: attachments.filter(({ id }) => id && !removedIds.includes(id)),
      added,
      rejected,
      onFiles,
      onRemoveKept: (attachmentId: string) => {
        setRemovedIds((current) => [...current, attachmentId]);
      },
      onRemoveAdded: (key: string) => {
        setAdded((current) => current.filter((pending) => pending.key !== key));
      },
    },
    files,
  };
};
