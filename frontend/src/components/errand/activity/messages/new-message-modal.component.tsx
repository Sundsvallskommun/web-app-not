'use client';

import { EnrichedSupportErrand } from '@data-contracts/backend/data-contracts';
import { Button, FormControl, FormErrorMessage, FormLabel, Input, Modal, Select, Textarea } from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { Send } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { useAttachments } from '../../attachments/use-attachments';
import { usePendingFiles } from '../../attachments/use-pending-files';
import { SHORT_TEXT_MAX_LENGTH } from '../../shared/text-lengths';
import { newMessageTypes, reachesEService } from './message-channels';
import MessageFilesFields, { MAX_MESSAGE_FILES } from './message-files-fields.component';
import { hasRecipients, MessageDraft, NewMessageType, subjectMaxLength, takesFiles } from './message-helpers';
import RecipientList from './recipient-list.component';
import { SendOutcome } from './use-message-actions';
import { startingRecipients, useRecipients } from './use-recipients';

interface NewMessageForm {
  subject: string;
  body: string;
  attachmentIds: string[];
}

interface NewMessageModalProps {
  /** Sends what the handler entered; the dialog stays open meanwhile, and is closed by the caller when all went. */
  onSend: (draft: MessageDraft, files: File[]) => Promise<SendOutcome>;
  sending: boolean;
  onClose: () => void;
}

/**
 * As Draken: an errand from an e-service is answered there. Else an SMS only when the primary stakeholder has a phone
 * number and no email address.
 */
const startingType = (errand: EnrichedSupportErrand | undefined): NewMessageType => {
  if (errand && reachesEService(errand)) return 'WEB_MESSAGE';
  const stakeholders = errand?.stakeholders ?? [];
  const smsOnly =
    startingRecipients(stakeholders, 'EMAIL').length === 0 && startingRecipients(stakeholders, 'SMS').length > 0;
  return smsOnly ? 'SMS' : 'EMAIL';
};

/**
 * "Nytt meddelande": an email or SMS to the errand's stakeholders and anyone typed in, one message each, or a message
 * to the e-service the errand came from or to the case owners on Mina sidor, where the errand can reach them.
 */
const NewMessageModal = ({ onSend, sending, onClose }: NewMessageModalProps) => {
  const { t } = useTranslation();
  const id = useId();
  const errand = useErrandStore((store) => store.errand);
  const stakeholders = errand?.stakeholders ?? [];
  const { state: attachmentsState } = useAttachments(errand?.id);
  const types = errand ? newMessageTypes(errand) : (['EMAIL', 'SMS'] as NewMessageType[]);
  const [type, setType] = useState<NewMessageType>(() => startingType(errand));
  const recipientState = useRecipients(stakeholders, type);
  const { recipients, setRecipients, chosen, setChosen, typed, setTyped, add } = recipientState;
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewMessageForm>({ defaultValues: { attachmentIds: [] } });
  const { fieldProps, files } = usePendingFiles();
  const errandFiles = attachmentsState.status === 'loaded' ? attachmentsState.attachments : [];
  const email = type === 'EMAIL';
  const toRecipients = hasRecipients(type);
  const withFiles = takesFiles(type);
  const tooManyFiles = withFiles && files.added.length > MAX_MESSAGE_FILES;

  const required = (message: string) => (value: string) => !!value.trim() || message;

  const changeType = (next: NewMessageType) => {
    setType(next);
    recipientState.restart(next);
  };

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
      label={t('supporterrand:messages.new_title')}
      className="w-[64rem] max-w-full"
    >
      <Modal.Content className="flex flex-col gap-24">
        {/* Side by side, as in Figma, to keep the dialog low. */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-16">
          {toRecipients ?
            <FormControl id={`${id}-chosen`} className="w-full">
              <FormLabel>{t('supporterrand:messages.add_party')}</FormLabel>
              <div className="flex gap-8">
                <Select
                  className="grow min-w-0"
                  value={chosen}
                  onChange={(event) => {
                    setChosen(event.target.value);
                  }}
                >
                  <Select.Option value="">{t('supporterrand:messages.choose_party')}</Select.Option>
                  {recipientState.choicesFor(type).map(({ value, label }) => (
                    <Select.Option key={value} value={value}>
                      {label}
                    </Select.Option>
                  ))}
                </Select>
                <Button
                  variant="secondary"
                  disabled={!chosen}
                  onClick={() => {
                    add(type, chosen, 'chosen');
                  }}
                >
                  {t('supporterrand:messages.add')}
                </Button>
              </div>
            </FormControl>
          : null}
          <FormControl id={`${id}-type`} className="w-full" required>
            <FormLabel>{t('supporterrand:messages.channel')}</FormLabel>
            <Select
              className="w-full"
              value={type}
              onChange={(event) => {
                changeType(event.target.value as NewMessageType);
              }}
            >
              {types.map((option) => (
                <Select.Option key={option} value={option}>
                  {t(`supporterrand:messages.type.${option}`)}
                </Select.Option>
              ))}
            </Select>
          </FormControl>
        </div>
        {toRecipients ?
          <>
            <FormControl id={`${id}-typed`} className="w-full">
              <FormLabel>
                {t(email ? 'supporterrand:messages.add_email' : 'supporterrand:messages.add_phone')}
              </FormLabel>
              <div className="flex gap-8">
                <Input
                  className="grow min-w-0"
                  type={email ? 'email' : 'tel'}
                  maxLength={SHORT_TEXT_MAX_LENGTH}
                  placeholder={t(
                    email ? 'supporterrand:messages.email_placeholder' : 'supporterrand:messages.phone_placeholder'
                  )}
                  value={typed}
                  onChange={(event) => {
                    setTyped(event.target.value);
                  }}
                  onKeyDown={(event) => {
                    if (event.key !== 'Enter') return;
                    event.preventDefault();
                    add(type, typed, 'typed');
                  }}
                />
                <Button
                  variant="secondary"
                  disabled={!typed.trim()}
                  onClick={() => {
                    add(type, typed, 'typed');
                  }}
                >
                  {t('supporterrand:messages.add')}
                </Button>
              </div>
            </FormControl>
            <RecipientList
              recipients={recipients}
              error={recipientState.error}
              onRemove={(recipient) => {
                setRecipients((current) => current.filter((other) => other !== recipient));
              }}
            />
          </>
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
