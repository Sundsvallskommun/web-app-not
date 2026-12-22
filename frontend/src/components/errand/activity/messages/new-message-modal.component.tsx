'use client';

import { Button, FormControl, FormErrorMessage, FormLabel, Input, Modal, Select, Textarea } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { Send } from 'lucide-react';
import { useId } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAttachments } from '../../attachments/use-attachments';
import { usePendingFiles } from '../../attachments/use-pending-files';
import MessageFilesFields, { MAX_MESSAGE_FILES } from './message-files-fields.component';
import { hasRecipients, MessageDraft, NewMessageType, subjectMaxLength, takesFiles } from './message-helpers';
import { RELATED_ERRAND } from './message-threads';
import RecipientFields from './recipient-fields.component';
import { SendOutcome } from './use-message-actions';
import { MessageableErrand } from './use-messageable-errands';
import { useRecipients } from './use-recipients';

interface NewMessageForm {
  subject: string;
  body: string;
  attachmentIds: string[];
  relationId: string;
}

/** "AOT-26120045 – Nytt ärende (Verksamheten)". */
const relatedErrandLabel = ({ errandNumber, title, department }: MessageableErrand) =>
  `${[errandNumber, title].filter(Boolean).join(' – ')} (${department})`;

/** The relation chosen, and the topic as Draken names the conversation: "<this errand> - <the other>". */
const relationOf = (relatedErrands: MessageableErrand[], relationId: string, errandNumber?: string) => {
  const related = relatedErrands.find((candidate) => candidate.relationId === relationId);
  if (!related) return undefined;
  return { id: related.relationId, topic: [errandNumber, related.errandNumber].filter(Boolean).join(' - ') };
};

interface NewMessageModalProps {
  /** The channel chosen before the dialog opened. */
  type: NewMessageType;
  /** The related errands a message can go to. */
  relatedErrands?: MessageableErrand[];
  /** Sends what the handler entered; the dialog stays open meanwhile, and is closed by the caller when all went. */
  onSend: (draft: MessageDraft, files: File[]) => Promise<SendOutcome>;
  sending: boolean;
  onClose: () => void;
}

/**
 * "Nytt meddelande: <channel>": an email or SMS to the errand's stakeholders and anyone typed in, one message each, or a
 * message to the e-service the errand came from, to the case owners on Mina sidor or to the handlers of a related errand.
 */
const NewMessageModal = ({ type, relatedErrands = [], onSend, sending, onClose }: NewMessageModalProps) => {
  const { t } = useTranslation();
  const id = useId();
  const errand = useErrandStore((store) => store.errand);
  const stakeholders = errand?.stakeholders ?? [];
  const { state: attachmentsState } = useAttachments(errand?.id);
  const recipientState = useRecipients(stakeholders, type);
  const { recipients, setRecipients } = recipientState;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewMessageForm>({
    defaultValues: { attachmentIds: [], relationId: relatedErrands[0]?.relationId ?? '' },
  });
  const { fieldProps, files } = usePendingFiles();
  const errandFiles = attachmentsState.status === 'loaded' ? attachmentsState.attachments : [];
  const email = type === 'EMAIL';
  const toRecipients = hasRecipients(type);
  const withFiles = takesFiles(type);
  const tooManyFiles = withFiles && files.added.length > MAX_MESSAGE_FILES;
  const toRelatedErrand = type === RELATED_ERRAND;

  const required = (message: string) => (value: string) => !!value.trim() || message;

  const submit = handleSubmit(async (form) => {
    if (toRecipients && recipients.length === 0) {
      recipientState.setError(t('supporterrand:messages.recipient_none'));
      return;
    }
    if (tooManyFiles) return;
    const { failed } = await onSend(
      {
        type,
        recipients: toRecipients ? recipients : [],
        subject: form.subject,
        body: form.body,
        attachmentIds: withFiles ? form.attachmentIds : [],
        ...(toRelatedErrand && { relation: relationOf(relatedErrands, form.relationId, errand?.errandNumber) }),
      },
      withFiles ? files.added : []
    );
    // Those it went to are taken off, so that sending again only reaches the rest.
    if (toRecipients) setRecipients(failed);
  });

  return (
    <Modal
      show
      onClose={sending ? undefined : onClose}
      label={t('supporterrand:messages.new_title_channel', {
        channel: t(`supporterrand:messages.type.${type}`),
      })}
      className="w-[64rem] max-w-full"
    >
      <Modal.Content className="flex flex-col gap-24">
        {toRecipients ?
          <RecipientFields id={id} email={email} recipientState={recipientState} />
        : null}
        {toRelatedErrand ?
          <FormControl id={`${id}-related-errand`} className="w-full" required>
            <FormLabel>{t('supporterrand:messages.related_errand')}</FormLabel>
            <Select className="w-full" {...register('relationId', { shouldUnregister: true })}>
              {relatedErrands.map((related) => (
                <Select.Option key={related.relationId} value={related.relationId}>
                  {relatedErrandLabel(related)}
                </Select.Option>
              ))}
            </Select>
          </FormControl>
        : null}
        {email ?
          <FormControl id={`${id}-subject`} className="w-full" required invalid={!!errors.subject}>
            <FormLabel>{t('supporterrand:messages.subject')}</FormLabel>
            <Input
              maxLength={subjectMaxLength(errand?.errandNumber)}
              {...register('subject', {
                shouldUnregister: true,
                validate: required(t('supporterrand:messages.subject_required')),
              })}
            />
            {errors.subject ?
              <FormErrorMessage>{errors.subject.message}</FormErrorMessage>
            : null}
          </FormControl>
        : null}
        <FormControl id={`${id}-body`} className="w-full" required invalid={!!errors.body}>
          <FormLabel>{t('supporterrand:messages.body')}</FormLabel>
          <Textarea
            className="w-full"
            rows={8}
            placeholder={t('supporterrand:messages.body_placeholder')}
            {...register('body', { validate: required(t('supporterrand:messages.body_required')) })}
          />
          {errors.body ?
            <FormErrorMessage>{errors.body.message}</FormErrorMessage>
          : null}
        </FormControl>
        {withFiles ?
          <MessageFilesFields
            errandFiles={errandFiles}
            attachmentIds={register('attachmentIds')}
            fieldProps={fieldProps}
            tooManyFiles={tooManyFiles}
            sending={sending}
          />
        : null}
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={sending}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          leftIcon={<Send />}
          loading={sending}
          loadingText={t('supporterrand:messages.sending')}
          disabled={tooManyFiles}
          onClick={() => void submit()}
        >
          {t('supporterrand:messages.send')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default NewMessageModal;
