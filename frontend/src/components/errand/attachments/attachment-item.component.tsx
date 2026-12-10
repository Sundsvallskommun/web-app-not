'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Button } from '@sk-web-gui/react';
import dayjs from 'dayjs';
import { Download, FileText, ImageIcon, Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import ItemMenu, { ItemMenuChoice } from '../details/shared/item-menu.component';
import { formatFileSize, isImage, purposeLabel } from './attachment-helpers';

/** What can be done with an attachment. Edit and remove are left out on a closed errand. */
export interface AttachmentRowActions {
  onDownload: (attachment: SupportErrandAttachment) => void;
  onEdit?: (attachment: SupportErrandAttachment) => void;
  onRemove?: (attachment: SupportErrandAttachment) => void;
}

export const AttachmentIcon = ({ attachment }: { attachment: SupportErrandAttachment }) => {
  const Icon = isImage(attachment) ? ImageIcon : FileText;
  return (
    <span className="grid place-items-center shrink-0 w-36 h-36 rounded-utility bg-vattjom-surface-accent text-vattjom-text-primary">
      <Icon aria-hidden size={20} />
    </span>
  );
};

/** The attachment's "Ta bort" button and "..." menu, shared by the sidebar and the list of all attachments. */
export const AttachmentButtons = ({
  attachment,
  actions,
}: {
  attachment: SupportErrandAttachment;
  actions: AttachmentRowActions;
}) => {
  const { t } = useTranslation();
  const name = attachment.fileName ?? t('supporterrand:attachments.unnamed');
  const { onDownload, onEdit, onRemove } = actions;
  const choices: ItemMenuChoice[] = [
    ...(onEdit ?
      [
        {
          label: t('supporterrand:attachments.edit'),
          icon: Pencil,
          onSelect: () => {
            onEdit(attachment);
          },
        },
      ]
    : []),
    {
      label: t('supporterrand:attachments.download'),
      icon: Download,
      onSelect: () => {
        onDownload(attachment);
      },
    },
  ];
  return (
    <div className="flex items-center shrink-0">
      {onRemove ?
        <Button
          type="button"
          size="sm"
          variant="tertiary"
          showBackground={false}
          iconButton
          aria-label={t('supporterrand:attachments.remove_named', { name })}
          onClick={() => {
            onRemove(attachment);
          }}
        >
          <Trash2 aria-hidden />
        </Button>
      : null}
      <ItemMenu label={t('supporterrand:attachments.more_choices', { name })} choices={choices} />
    </div>
  );
};

/** One attachment in the sidebar: its name and purpose, the channel it came through, its size and when it came in. */
const AttachmentItem = ({
  attachment,
  actions,
}: {
  attachment: SupportErrandAttachment;
  actions: AttachmentRowActions;
}) => {
  const { t } = useTranslation();
  const received = attachment.received ?? attachment.created;
  const details = [
    attachment.channel ? t(`supporterrand:attachments.channel.${attachment.channel}`) : undefined,
    attachment.fileSize === undefined ? undefined : formatFileSize(attachment.fileSize),
    received ? dayjs(received).format('YYYY-MM-DD') : undefined,
  ].filter(Boolean);
  return (
    <li className="flex items-center gap-12 py-8">
      <AttachmentIcon attachment={attachment} />
      <div className="grow min-w-0 break-words">
        <span className="font-bold">{attachment.fileName ?? t('supporterrand:attachments.unnamed')}</span>
        {attachment.purpose ?
          <span className="text-dark-secondary"> ({purposeLabel(attachment.purpose)})</span>
        : null}
        <span className="block text-small text-dark-secondary">{details.join(' · ')}</span>
      </div>
      <AttachmentButtons attachment={attachment} actions={actions} />
    </li>
  );
};

export default AttachmentItem;
