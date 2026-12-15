'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { useTranslation } from 'react-i18next';

import AttachmentDropZone from './attachment-drop-zone.component';
import AttachmentItem from './attachment-item.component';
import PendingFileItem from './pending-file-item.component';

/** A file picked to add, not yet saved. */
export interface PickedFile {
  key: string;
  file: File;
}

interface FilesFieldProps {
  /** Files it already has and that aren't taken off. */
  kept: SupportErrandAttachment[];
  /** Files picked, saved with it. */
  added: PickedFile[];
  /** Why picked files were turned away. */
  rejected: string[];
  saving: boolean;
  onDownload: (attachment: SupportErrandAttachment) => void;
  onFiles: (picked: File[]) => void;
  onRemoveKept: (attachmentId: string) => void;
  onRemoveAdded: (key: string) => void;
}

/** The files of a measure, note or message: those it has, those picked to add, and where to drop more. */
const FilesField = ({
  kept,
  added,
  rejected,
  saving,
  onDownload,
  onFiles,
  onRemoveKept,
  onRemoveAdded,
}: FilesFieldProps) => {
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

export default FilesField;
