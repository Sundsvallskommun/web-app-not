'use client';

import { SupportErrandAttachment, SupportMetadataOption } from '@data-contracts/backend/data-contracts';
import { Button, Label, Modal, Table } from '@sk-web-gui/react';
import dayjs from 'dayjs';
import { SearchX, Upload } from 'lucide-react';
import { ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';

import AttachmentFilters from './attachment-filters.component';
import {
  allPurposeOptions,
  ATTACHMENT_CHANNELS,
  AttachmentFilter,
  formatFileSize,
  matchesFilter,
  NO_FILTER,
  NO_PURPOSE,
  purposeLabel,
} from './attachment-helpers';
import { AttachmentButtons, AttachmentIcon, AttachmentRowActions } from './attachment-item.component';

interface AllAttachmentsModalProps {
  attachments: SupportErrandAttachment[];
  /** The namespace's attachment purposes, deprecated ones too, to filter by. */
  purposes: SupportMetadataOption[] | undefined;
  actions: AttachmentRowActions;
  /** Left out on a closed errand. */
  onUpload?: () => void;
  onClose: () => void;
  /** A dialog opened from here, such as "Ta bort bilaga", rendered inside so it opens on top of this one. */
  children?: ReactNode;
}

const AttachmentTable = ({
  attachments,
  actions,
}: {
  attachments: SupportErrandAttachment[];
  actions: AttachmentRowActions;
}) => {
  const { t } = useTranslation();
  return (
    // The table's inner wrapper clips what overflows it, which cut off the "..." menu of the last rows: its panel is
    // positioned in the table and only moves to stay inside the window. Nothing clips here, and long names wrap instead
    // of scrolling.
    <Table
      aria-label={t('supporterrand:attachments.all_title')}
      scrollable={false}
      className="[&>.sk-table-wrapper-inside]:overflow-visible"
    >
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
                {attachment.channel ?
                  <Label rounded color="tertiary">
                    {t(`supporterrand:attachments.channel.${attachment.channel}`)}
                  </Label>
                : '–'}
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
  );
};

/** Nothing matches the filter: says so and offers to clear it. */
const NoMatch = ({ onClear }: { onClear: () => void }) => {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col items-center gap-6 py-32 text-center">
      <SearchX aria-hidden size={32} />
      <span className="font-bold">{t('supporterrand:attachments.no_match')}</span>
      <span className="text-small text-dark-secondary">{t('supporterrand:attachments.no_match_hint')}</span>
      <Button variant="secondary" size="sm" className="mt-12" onClick={onClear}>
        {t('supporterrand:attachments.clear_filter')}
      </Button>
    </div>
  );
};

/** "Bilagor": every attachment of the errand, newest first, which can be filtered by channel and purpose. */
const AllAttachmentsModal = ({
  attachments,
  purposes,
  actions,
  onUpload,
  onClose,
  children,
}: AllAttachmentsModalProps) => {
  const { t } = useTranslation();
  const [filter, setFilter] = useState<AttachmentFilter>(NO_FILTER);
  const shown = attachments.filter((attachment) => matchesFilter(attachment, filter));
  const channelFilterOptions = ATTACHMENT_CHANNELS.map((channel) => ({
    value: channel,
    label: t(`supporterrand:attachments.channel.${channel}`),
  }));
  const purposeFilterOptions = [
    { value: NO_PURPOSE, label: t('supporterrand:attachments.no_purpose') },
    ...allPurposeOptions(purposes).map(({ id, label, deprecated }) => ({
      value: id,
      label: deprecated ? t('supporterrand:attachments.deprecated_purpose', { purpose: label }) : label,
    })),
  ];

  const list = () => {
    if (attachments.length === 0)
      return <p className="m-0 italic text-dark-secondary">{t('supporterrand:attachments.empty')}</p>;
    if (shown.length === 0)
      return (
        <NoMatch
          onClear={() => {
            setFilter(NO_FILTER);
          }}
        />
      );
    return <AttachmentTable attachments={shown} actions={actions} />;
  };

  return (
    <Modal show onClose={onClose} label={t('supporterrand:attachments.all_title')} className="w-[96rem] max-w-full">
      <Modal.Content className="flex flex-col gap-16">
        <div className="flex flex-wrap items-center justify-between gap-12">
          {attachments.length > 0 ?
            <AttachmentFilters
              filter={filter}
              channelOptions={channelFilterOptions}
              purposeOptions={purposeFilterOptions}
              onChange={setFilter}
            />
          : <span />}
          {onUpload ?
            <Button variant="secondary" size="md" leftIcon={<Upload aria-hidden />} onClick={onUpload}>
              {t('supporterrand:attachments.upload')}
            </Button>
          : null}
        </div>
        {list()}
        {children}
      </Modal.Content>
    </Modal>
  );
};

export default AllAttachmentsModal;
