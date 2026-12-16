'use client';

import { SupportCommunicationAttachment, SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Button, Link, Spinner } from '@sk-web-gui/react';
import { useMetadataStore } from '@stores/index';
import { ArrowRight, Upload } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import RemoveModal from '../shared/remove-modal.component';
import SidebarSection from '../sidebar/sidebar-section.component';
import AllAttachmentsModal from './all-attachments-modal.component';
import { purposeOptions } from './attachment-helpers';
import AttachmentItem, { AttachmentRowActions } from './attachment-item.component';
import EditAttachmentModal from './edit-attachment-modal.component';
import UploadAttachmentsModal from './upload-attachments-modal.component';
import { useAttachmentActions } from './use-attachment-actions';
import { useAttachments } from './use-attachments';

/** How many of the newest attachments the sidebar shows; "Visa alla bilagor" shows the rest. */
const LATEST_COUNT = 3;

type Dialog = { action: 'upload' } | { action: 'edit' | 'remove'; attachment: SupportErrandAttachment };

interface ErrandAttachmentsProps {
  /** Left out for a new errand, which cannot hold attachments until it is saved. */
  errandId?: string;
  /** A closed errand's attachments can be downloaded, not uploaded, changed or removed. */
  locked: boolean;
  /** Ids of the files of the errand's measures, notes and messages; the list is read again when they change. */
  linkedFiles?: string;
  /** The files of the errand's messages, which SupportManagement can't remove from the errand. */
  messageFiles?: SupportCommunicationAttachment[];
  /** Told when an attachment has been removed, which also takes it off any to-do or other measure that had it. */
  onRemoved?: () => void;
}

/** "Bilagor" in the errand sidebar: the newest attachments, uploading more, and every attachment on request. */
const ErrandAttachments = ({ errandId = '', locked, linkedFiles, messageFiles, onRemoved }: ErrandAttachmentsProps) => {
  const { t } = useTranslation();
  const { state, reload } = useAttachments(errandId || undefined, linkedFiles);
  const actions = useAttachmentActions(errandId, reload, messageFiles);
  const metadataPurposes = useMetadataStore((store) => store.supportMetadata?.attachmentPurposes);
  const [dialog, setDialog] = useState<Dialog>();
  const [showAll, setShowAll] = useState(false);

  const editable = !locked && !!errandId;
  const attachments = state.status === 'loaded' ? state.attachments : [];
  const close = () => {
    setDialog(undefined);
  };
  const closeIfDone = async (done: Promise<boolean>) => {
    if (await done) close();
  };

  const rowActions: AttachmentRowActions = {
    onDownload: (attachment) => void actions.download(attachment),
    ...(editable ?
      {
        onEdit: (attachment) => {
          setDialog({ action: 'edit', attachment });
        },
        onRemove: (attachment) => {
          setDialog({ action: 'remove', attachment });
        },
      }
    : {}),
  };
  const openUpload =
    editable ?
      () => {
        setDialog({ action: 'upload' });
      }
    : undefined;

  const dialogs = (
    <>
      {dialog?.action === 'upload' ?
        <UploadAttachmentsModal
          purposes={purposeOptions(metadataPurposes)}
          uploading={actions.saving}
          onUpload={actions.upload}
          onClose={close}
        />
      : null}
      {dialog?.action === 'edit' ?
        <EditAttachmentModal
          attachment={dialog.attachment}
          purposes={purposeOptions(metadataPurposes, dialog.attachment.purpose?.id)}
          saving={actions.saving}
          onSave={(purposeId) => void closeIfDone(actions.setPurpose(dialog.attachment, purposeId))}
          onClose={close}
        />
      : null}
      {dialog?.action === 'remove' ?
        <RemoveModal
          title={t('supporterrand:attachments.remove_title')}
          question={t('supporterrand:attachments.remove_question', {
            name: dialog.attachment.fileName ?? t('supporterrand:attachments.unnamed'),
          })}
          removeLabel={t('supporterrand:attachments.remove')}
          saving={actions.saving}
          onRemove={() =>
            void closeIfDone(
              actions.remove(dialog.attachment).then((removed) => {
                if (removed) onRemoved?.();
                return removed;
              })
            )
          }
          onClose={close}
        />
      : null}
    </>
  );

  const content = () => {
    if (state.status === 'loading') return <Spinner size={3} aria-label={t('supporterrand:attachments.loading')} />;
    if (state.status === 'failed')
      return (
        <p role="alert" className="m-0 text-error">
          {t('supporterrand:attachments.failed')}
        </p>
      );
    if (attachments.length === 0)
      return <p className="m-0 italic text-dark-secondary">{t('supporterrand:attachments.empty')}</p>;
    return (
      <div className="flex flex-col">
        <span className="text-small text-dark-secondary mb-4">{t('supporterrand:attachments.latest')}</span>
        <ul aria-label={t('supporterrand:sidebar.attachments')} className="list-none m-0 p-0">
          {attachments.slice(0, LATEST_COUNT).map((attachment) => (
            <AttachmentItem key={attachment.id} attachment={attachment} actions={rowActions} />
          ))}
        </ul>
        <Link
          as="button"
          type="button"
          className="self-start mt-12 inline-flex items-center gap-6"
          onClick={() => {
            setShowAll(true);
          }}
        >
          {t('supporterrand:attachments.show_all')}
          <ArrowRight aria-hidden size={16} />
        </Link>
      </div>
    );
  };

  return (
    <SidebarSection
      title={t('supporterrand:sidebar.attachments')}
      count={attachments.length}
      action={
        openUpload && state.status === 'loaded' ?
          <Button
            type="button"
            size="md"
            variant="tertiary"
            showBackground={false}
            leftIcon={<Upload aria-hidden />}
            aria-label={t('supporterrand:attachments.upload_title')}
            onClick={openUpload}
          >
            {t('supporterrand:attachments.upload')}
          </Button>
        : null
      }
      dialogs={
        showAll ?
          <AllAttachmentsModal
            attachments={attachments}
            purposes={metadataPurposes}
            actions={rowActions}
            onUpload={openUpload}
            onClose={() => {
              if (!dialog) setShowAll(false);
            }}
          >
            {dialogs}
          </AllAttachmentsModal>
        : dialogs
      }
    >
      {content()}
    </SidebarSection>
  );
};

export default ErrandAttachments;
