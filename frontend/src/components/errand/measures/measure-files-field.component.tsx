'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

import AttachmentDropZone from '../attachments/attachment-drop-zone.component';
import AttachmentItem from '../attachments/attachment-item.component';
import PendingFileItem from '../attachments/pending-file-item.component';

/** A file picked to add to a measure. */
export interface PendingMeasureFile {
  key: string;
  file: File;
}

interface MeasureFilesFieldProps {
  /** Files already on the measure and not taken off it. */
  kept: SupportErrandAttachment[];
  /** Files picked, saved with the measure. */
  added: PendingMeasureFile[];
  /** Why picked files were turned away. */
  rejected: string[];
  saving: boolean;
  onDownload: (attachment: SupportErrandAttachment) => void;
  onFiles: (picked: File[]) => void;
  onRemoveKept: (attachmentId: string) => void;
  onRemoveAdded: (key: string) => void;
}

/** The measure's files: those it has, those picked to add, and where to drop more. */
const MeasureFilesField = ({
  kept,
  added,
  rejected,
  saving,
  onDownload,
  onFiles,
  onRemoveKept,
  onRemoveAdded,
}: MeasureFilesFieldProps) => {
  const { t } = useTranslation();
  return (
    <fieldset className="m-0 p-0 border-0 min-w-0 flex flex-col gap-12">
      <legend className="p-0 mb-8 text-label-medium">{t('supporterrand:todos.attachments')}</legend>
      {kept.length > 0 ?
        <ul aria-label={t('supporterrand:todos.attachments')} className="list-none m-0 p-0">
          {kept.map((attachment) => (
            <AttachmentItem
              key={attachment.id}
              attachment={attachment}
              actions={{
                onDownload,
                onRemove: ({ id }) => {
                  if (id) onRemoveKept(id);
                },
              }}
            />
          ))}
        </ul>
      : null}
      {added.length > 0 ?
        <ul aria-label={t('supporterrand:attachments.selected', { count: added.length })} className="list-none m-0 p-0">
          {added.map(({ key, file }) => (
            <PendingFileItem
              key={key}
              file={file}
              disabled={saving}
              onRemove={() => {
                onRemoveAdded(key);
              }}
            />
          ))}
        </ul>
      : null}
      <AttachmentDropZone onFiles={onFiles} disabled={saving} />
      {rejected.length > 0 ?
        <ul role="alert" className="m-0 pl-20 text-error-text-primary text-small">
          {rejected.map((problem) => (
            <li key={problem}>{problem}</li>
          ))}
        </ul>
      : null}
    </fieldset>
  );
};

export default MeasureFilesField;
