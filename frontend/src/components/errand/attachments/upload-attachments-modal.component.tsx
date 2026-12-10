'use client';

import { Button, Modal, Select } from '@sk-web-gui/react';
import { FileText, X } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import AttachmentDropZone from './attachment-drop-zone.component';
import {
  ATTACHMENT_CHANNELS,
  fileProblem,
  formatFileSize,
  isUploadChannel,
  MAX_ATTACHMENT_MEGABYTES,
  PurposeOption,
} from './attachment-helpers';
import { PendingFile } from './use-attachment-actions';

interface UploadAttachmentsModalProps {
  purposes: PurposeOption[];
  /** Uploads the files; resolves to those that failed. */
  onUpload: (files: PendingFile[]) => Promise<PendingFile[]>;
  uploading: boolean;
  onClose: () => void;
}

/**
 * "Ladda upp bilagor": the handler drops or picks one or more files, says for each the channel it came through, and may give each a purpose. Files that fail to
 * upload stay in the list, marked, for another try; the dialog closes once every file is uploaded.
 */
const UploadAttachmentsModal = ({ purposes, onUpload, uploading, onClose }: UploadAttachmentsModalProps) => {
  const { t } = useTranslation();
  const [files, setFiles] = useState<PendingFile[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const nextKey = useRef(0);

  const addFiles = (picked: File[]) => {
    const accepted: PendingFile[] = [];
    const problems: string[] = [];
    for (const file of picked) {
      const problem = fileProblem(file);
      if (problem)
        problems.push(
          t(`supporterrand:attachments.rejected.${problem}`, { name: file.name, max: MAX_ATTACHMENT_MEGABYTES })
        );
      else accepted.push({ key: String(nextKey.current++), file, channel: '', purposeId: '' });
    }
    setRejected(problems);
    setFiles((current) => [...current, ...accepted]);
  };

  const update = (key: string, changes: Partial<PendingFile>) => {
    setFiles((current) => current.map((pending) => (pending.key === key ? { ...pending, ...changes } : pending)));
  };

  const missingChannel = files.some((pending) => !pending.channel);

  const onSubmit = async () => {
    const failed = await onUpload(files);
    if (failed.length === 0) onClose();
    else setFiles(failed);
  };

  return (
    <Modal
      show
      onClose={uploading ? undefined : onClose}
      label={t('supporterrand:attachments.upload_title')}
      className="w-[72rem] max-w-full"
    >
      <Modal.Content className="flex flex-col gap-20">
        <AttachmentDropZone onFiles={addFiles} disabled={uploading} />
        {rejected.length > 0 ?
          <ul role="alert" className="m-0 pl-20 text-error-text-primary text-small">
            {rejected.map((problem) => (
              <li key={problem}>{problem}</li>
            ))}
          </ul>
        : null}
        {files.length > 0 ?
          <div className="flex flex-col">
            <h3 className="text-label-medium mb-4">
              {t('supporterrand:attachments.selected', { count: files.length })}
            </h3>
            <ul className="list-none m-0 p-0">
              {files.map((pending) => (
                <li key={pending.key} className="flex items-center gap-12 py-8 border-b-1 border-divider">
                  <FileText aria-hidden size={20} className="shrink-0" />
                  <div className="grow min-w-0 break-words">
                    {pending.file.name}{' '}
                    <span className="text-small text-dark-secondary">{formatFileSize(pending.file.size)}</span>
                    {pending.failed ?
                      <span className="block text-small text-error-text-primary">
                        {t('supporterrand:attachments.not_uploaded')}
                      </span>
                    : null}
                  </div>
                  <Select
                    size="sm"
                    className="w-[20rem] shrink-0"
                    aria-label={t('supporterrand:attachments.channel_for', { name: pending.file.name })}
                    aria-required
                    value={pending.channel}
                    disabled={uploading}
                    onChange={(event) => {
                      const channel = event.target.value;
                      update(pending.key, { channel: isUploadChannel(channel) ? channel : '' });
                    }}
                  >
                    <Select.Option value="" disabled>
                      {t('supporterrand:attachments.choose_channel')}
                    </Select.Option>
                    {ATTACHMENT_CHANNELS.map((channel) => (
                      <Select.Option key={channel} value={channel}>
                        {t(`supporterrand:attachments.channel.${channel}`)}
                      </Select.Option>
                    ))}
                  </Select>
                  {purposes.length > 0 ?
                    <Select
                      size="sm"
                      className="w-[20rem] shrink-0"
                      aria-label={t('supporterrand:attachments.purpose_for', { name: pending.file.name })}
                      value={pending.purposeId}
                      disabled={uploading}
                      onChange={(event) => {
                        update(pending.key, { purposeId: event.target.value });
                      }}
                    >
                      <Select.Option value="">{t('supporterrand:attachments.no_purpose')}</Select.Option>
                      {purposes.map((purpose) => (
                        <Select.Option key={purpose.id} value={purpose.id}>
                          {purpose.label}
                        </Select.Option>
                      ))}
                    </Select>
                  : null}
                  <Button
                    type="button"
                    size="sm"
                    variant="tertiary"
                    showBackground={false}
                    iconButton
                    disabled={uploading}
                    aria-label={t('supporterrand:attachments.remove_file', { name: pending.file.name })}
                    onClick={() => {
                      setFiles((current) => current.filter(({ key }) => key !== pending.key));
                    }}
                  >
                    <X aria-hidden />
                  </Button>
                </li>
              ))}
            </ul>
          </div>
        : null}
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={uploading}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          onClick={() => void onSubmit()}
          disabled={files.length === 0 || missingChannel}
          loading={uploading}
          loadingText={t('supporterrand:attachments.uploading')}
        >
          {t('supporterrand:attachments.upload_files', { count: files.length })}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default UploadAttachmentsModal;
