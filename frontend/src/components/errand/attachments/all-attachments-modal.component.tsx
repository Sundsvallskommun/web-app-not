'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Button, Label, Modal, Table } from '@sk-web-gui/react';
import dayjs from 'dayjs';
import { Upload } from 'lucide-react';
import { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { attachmentSource, formatFileSize, purposeLabel } from './attachment-helpers';
import { AttachmentButtons, AttachmentIcon, AttachmentRowActions } from './attachment-item.component';

interface AllAttachmentsModalProps {
  attachments: SupportErrandAttachment[];
  actions: AttachmentRowActions;
  /** Left out on a closed errand. */
  onUpload?: () => void;
  onClose: () => void;
  /** A dialog opened from here, such as "Ta bort bilaga", rendered inside so it opens on top of this one. */
  children?: ReactNode;
}

/** "Bilagor": every attachment of the errand, newest first. */
const AllAttachmentsModal = ({ attachments, actions, onUpload, onClose, children }: AllAttachmentsModalProps) => {
  const { t } = useTranslation();
  return (
    <Modal show onClose={onClose} label={t('supporterrand:attachments.all_title')} className="w-[96rem] max-w-full">
      <Modal.Content className="flex flex-col gap-16">
        {onUpload ?
          <div className="flex justify-end">
            <Button variant="secondary" size="sm" leftIcon={<Upload aria-hidden />} onClick={onUpload}>
              {t('supporterrand:attachments.upload')}
            </Button>
          </div>
        : null}
        {attachments.length === 0 ?
          <p className="m-0 italic text-dark-secondary">{t('supporterrand:attachments.empty')}</p>
        : <Table aria-label={t('supporterrand:attachments.all_title')} scrollable="x">
            <Table.Header>
              <Table.HeaderColumn>{t('supporterrand:attachments.file')}</Table.HeaderColumn>
              <Table.HeaderColumn>{t('supporterrand:attachments.purpose')}</Table.HeaderColumn>
              <Table.HeaderColumn>{t('supporterrand:attachments.source_label')}</Table.HeaderColumn>
              <Table.HeaderColumn>{t('supporterrand:attachments.date')}</Table.HeaderColumn>
              <Table.HeaderColumn>
                <span className="sr-only">{t('supporterrand:attachments.actions')}</span>
              </Table.HeaderColumn>
            </Table.Header>
            <Table.Body>
              {attachments.map((attachment) => {
                const source = attachmentSource(attachment);
                const received = attachment.received ?? attachment.created;
                return (
                  <Table.Row key={attachment.id}>
                    <Table.Column>
                      <div className="flex items-center gap-12 min-w-0">
                        <AttachmentIcon attachment={attachment} />
                        <span className="break-words">
                          <span className="block font-bold">
                            {attachment.fileName ?? t('supporterrand:attachments.unnamed')}
                          </span>
                          {attachment.fileSize === undefined ? null : (
                            <span className="text-dark-secondary">{formatFileSize(attachment.fileSize)}</span>
                          )}
                        </span>
                      </div>
                    </Table.Column>
                    <Table.Column>{attachment.purpose ? purposeLabel(attachment.purpose) : '–'}</Table.Column>
                    <Table.Column>
                      <Label
                        rounded
                        inverted={source === 'customer'}
                        color={source === 'customer' ? 'vattjom' : 'tertiary'}
                      >
                        {t(`supporterrand:attachments.source.${source}`)}
                      </Label>
                    </Table.Column>
                    <Table.Column className="whitespace-nowrap">
                      {received ? dayjs(received).format('YYYY-MM-DD') : '–'}
                    </Table.Column>
                    <Table.Column>
                      <AttachmentButtons attachment={attachment} actions={actions} />
                    </Table.Column>
                  </Table.Row>
                );
              })}
            </Table.Body>
          </Table>
        }
        {children}
      </Modal.Content>
    </Modal>
  );
};

export default AllAttachmentsModal;
