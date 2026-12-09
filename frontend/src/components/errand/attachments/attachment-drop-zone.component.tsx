'use client';

import { Upload } from 'lucide-react';
import { DragEvent, useId, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { MAX_ATTACHMENT_MEGABYTES } from './attachment-helpers';

/**
 * Where files are dropped or picked: the whole area is the file input's label, so a click, Enter or Space opens the
 * file picker. sk-web-gui's FileUpload is not used: it writes the files into whichever react-hook-form it sits in,
 * here the errand's own form, and turns a whole drop away when one file is not allowed. The input has no `accept`:
 * it filters by file type, which hides files such as Outlook's .msg on systems that know no type for them, so every
 * file is offered and fileProblem turns away the ones not allowed.
 */
const AttachmentDropZone = ({ onFiles, disabled }: { onFiles: (files: File[]) => void; disabled?: boolean }) => {
  const { t } = useTranslation();
  const inputId = useId();
  const [dragging, setDragging] = useState(false);

  const onDragOver = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    if (!disabled) setDragging(true);
  };
  const onDrop = (event: DragEvent<HTMLLabelElement>) => {
    event.preventDefault();
    setDragging(false);
    if (!disabled) onFiles(Array.from(event.dataTransfer.files));
  };

  return (
    <label
      htmlFor={inputId}
      onDragOver={onDragOver}
      onDragLeave={(event) => {
        if (event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget)) return;
        setDragging(false);
      }}
      onDrop={onDrop}
      data-dragging={dragging}
      className={[
        'flex flex-col items-center gap-8 p-28 text-center rounded-groups border-2 border-dashed cursor-pointer',
        'focus-within:outline focus-within:outline-2 focus-within:outline-offset-2',
        dragging ? 'border-vattjom-surface-primary bg-vattjom-surface-accent' : 'border-divider bg-background-100',
      ].join(' ')}
    >
      <Upload aria-hidden size={28} />
      <span className="font-bold">{t('supporterrand:attachments.drop_title')}</span>
      <span className="text-small text-dark-secondary">
        {t('supporterrand:attachments.drop_hint', { max: MAX_ATTACHMENT_MEGABYTES })}
      </span>
      <input
        id={inputId}
        type="file"
        multiple
        className="sr-only"
        disabled={disabled}
        onChange={(event) => {
          onFiles(Array.from(event.target.files ?? []));
          // Lets the same file be picked again after it was taken off the list.
          event.target.value = '';
        }}
      />
    </label>
  );
};

export default AttachmentDropZone;
