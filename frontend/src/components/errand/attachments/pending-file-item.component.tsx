'use client';

import { Button } from '@sk-web-gui/react';
import { FileText, X } from 'lucide-react';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { formatFileSize } from './attachment-helpers';

interface PendingFileItemProps {
  file: File;
  onRemove: () => void;
  disabled: boolean;
  /** Shown below the name, such as why the file was not uploaded. */
  note?: ReactNode;
  /** Shown before the remove button, such as a purpose to pick. */
  children?: ReactNode;
}

/** A file picked to upload but not yet uploaded, which can be taken out of the list. */
const PendingFileItem = ({ file, onRemove, disabled, note, children }: PendingFileItemProps) => {
  const { t } = useTranslation();
  return (
    <li className="flex items-center gap-12 py-8 border-b-1 border-divider">
      <FileText aria-hidden size={20} className="shrink-0" />
      <div className="grow min-w-0 break-words">
        {file.name} <span className="text-small text-dark-secondary">{formatFileSize(file.size)}</span>
        {note}
      </div>
      {children}
      <Button
        type="button"
        size="sm"
        variant="tertiary"
        showBackground={false}
        iconButton
        disabled={disabled}
        aria-label={t('supporterrand:attachments.remove_file', { name: file.name })}
        onClick={onRemove}
      >
        <X aria-hidden />
      </Button>
    </li>
  );
};

export default PendingFileItem;
