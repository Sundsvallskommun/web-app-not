'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Checkbox } from '@sk-web-gui/react';
import { UseFormRegisterReturn } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { purposeLabel } from '../../attachments/attachment-helpers';
import MeasureFilesField from '../../measures/measure-files-field.component';
import { usePendingFiles } from '../../measures/use-pending-files';

// Kept in step with the backend's MAX_MESSAGE_FILES (backend/src/utils/file-upload.ts).
export const MAX_MESSAGE_FILES = 10;

interface MessageFilesFieldsProps {
  /** Files already on the errand, to send along. */
  errandFiles: SupportErrandAttachment[];
  /** The checkboxes' registration in the message form. */
  attachmentIds: UseFormRegisterReturn;
  fieldProps: ReturnType<typeof usePendingFiles>['fieldProps'];
  tooManyFiles: boolean;
  sending: boolean;
}

/** An email's files: the errand's to tick, and new ones to add. */
const MessageFilesFields = ({
  errandFiles,
  attachmentIds,
  fieldProps,
  tooManyFiles,
  sending,
}: MessageFilesFieldsProps) => {
  const { t } = useTranslation();

  return (
    <>
      {errandFiles.length > 0 ?
        <fieldset className="m-0 p-0 border-0 flex flex-col gap-8">
          <legend className="text-label-medium mb-8 p-0">{t('supporterrand:messages.errand_attachments')}</legend>
          {errandFiles.map((attachment) =>
            attachment.id ?
              <Checkbox key={attachment.id} value={attachment.id} {...attachmentIds}>
                {attachment.fileName}
                {attachment.purpose ?
                  <span className="text-dark-secondary"> ({purposeLabel(attachment.purpose)})</span>
                : null}
              </Checkbox>
            : null
          )}
        </fieldset>
      : null}
      <MeasureFilesField {...fieldProps} saving={sending} onDownload={() => undefined} />
      {tooManyFiles ?
        <p role="alert" className="m-0 text-small text-error-text-primary">
          {t('supporterrand:messages.too_many_files', { max: MAX_MESSAGE_FILES })}
        </p>
      : null}
    </>
  );
};

export default MessageFilesFields;
