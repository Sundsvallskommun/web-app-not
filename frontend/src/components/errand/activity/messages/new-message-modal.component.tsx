'use client';

import {
  Button,
  Checkbox,
  Chip,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Input,
  Modal,
  Select,
  Textarea,
} from '@sk-web-gui/react';
import { useErrandStore } from '@stores/index';
import { Send } from 'lucide-react';
import { useId, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { purposeLabel } from '../../attachments/attachment-helpers';
import { useAttachments } from '../../attachments/use-attachments';
import MeasureFilesField from '../../measures/measure-files-field.component';
import { usePendingFiles } from '../../measures/use-pending-files';
import {
  defaultRecipient,
  MessageDraft,
  NewMessageType,
  recipientChoices,
  recipientProblem,
  SHORT_TEXT_MAX_LENGTH,
  subjectMaxLength,
  toRecipient,
} from './message-helpers';

const TYPES: NewMessageType[] = ['EMAIL', 'SMS'];
// Kept in step with the backend's MAX_MESSAGE_FILES (backend/src/utils/file-upload.ts).
const MAX_MESSAGE_FILES = 10;

interface NewMessageForm {
  subject: string;
  body: string;
  attachmentIds: string[];
}

interface NewMessageModalProps {
  /**
   * Sends what the handler entered and resolves to the recipients it failed for; the dialog stays open meanwhile,
   * and is closed by the caller when all went.
   */
  onSend: (draft: MessageDraft, files: File[]) => Promise<string[]>;
  sending: boolean;
  onClose: () => void;
}

/** "Nytt meddelande": an email or SMS to the errand's stakeholders and anyone typed in, one message each. */
const NewMessageModal = ({ onSend, sending, onClose }: NewMessageModalProps) => {
  const { t } = useTranslation();
  const id = useId();
  const errandId = useErrandStore((store) => store.errand?.id);
  const errandNumber = useErrandStore((store) => store.errand?.errandNumber);
  const stakeholders = useErrandStore((store) => store.errand?.stakeholders) ?? [];
  const { state: attachmentsState } = useAttachments(errandId);
  const startingRecipients = (type: NewMessageType) => {
    const recipient = defaultRecipient(stakeholders, type);
    return recipient ? [toRecipient(type, recipient)] : [];
  };
  // An SMS from the start only when the primary stakeholder has a phone number and no email address.
  const [type, setType] = useState<NewMessageType>(() =>
    startingRecipients('EMAIL').length === 0 && startingRecipients('SMS').length > 0 ? 'SMS' : 'EMAIL'
  );
  const [recipients, setRecipients] = useState<string[]>(() => startingRecipients(type));
  const [chosen, setChosen] = useState('');
  const [typed, setTyped] = useState('');
  const [recipientError, setRecipientError] = useState<string>();
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NewMessageForm>({ defaultValues: { attachmentIds: [] } });
  const { fieldProps, files } = usePendingFiles();
  const choices = recipientChoices(stakeholders, type).filter(
    ({ value }) => !recipients.includes(toRecipient(type, value))
  );
  const errandFiles = attachmentsState.status === 'loaded' ? attachmentsState.attachments : [];
  const email = type === 'EMAIL';
  const tooManyFiles = email && files.added.length > MAX_MESSAGE_FILES;

  const required = (message: string) => (value: string) => !!value.trim() || message;

  const changeType = (next: NewMessageType) => {
    setType(next);
    setRecipients(startingRecipients(next));
    setChosen('');
    setTyped('');
    setRecipientError(undefined);
  };

  /** Adds the recipient when it can be; `fromField` clears the field it came from. */
  const add = (value: string, fromField: 'chosen' | 'typed') => {
    const problem = recipientProblem(type, value, recipients);
    if (problem) {
      setRecipientError(t(`supporterrand:messages.recipient_${problem}`));
      return;
    }
    setRecipients((current) => [...current, toRecipient(type, value)]);
    setRecipientError(undefined);
    if (fromField === 'chosen') setChosen('');
    else setTyped('');
  };

  const submit = handleSubmit(async (form) => {
    if (recipients.length === 0) {
      setRecipientError(t('supporterrand:messages.recipient_none'));
      return;
    }
    if (tooManyFiles) return;
    const failed = await onSend(
      {
        type,
        recipients,
        subject: form.subject,
        body: form.body,
        attachmentIds: email ? form.attachmentIds : [],
      },
      email ? files.added : []
    );
    // Those it went to are taken off, so that sending again only reaches the rest.
    setRecipients(failed);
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
                {choices.map(({ value, label }) => (
                  <Select.Option key={value} value={value}>
                    {label}
                  </Select.Option>
                ))}
              </Select>
              <Button
                variant="secondary"
                disabled={!chosen}
                onClick={() => {
                  add(chosen, 'chosen');
                }}
              >
                {t('supporterrand:messages.add')}
              </Button>
            </div>
          </FormControl>
          <FormControl id={`${id}-type`} className="w-full" required>
            <FormLabel>{t('supporterrand:messages.channel')}</FormLabel>
            <Select
              className="w-full"
              value={type}
              onChange={(event) => {
                changeType(event.target.value as NewMessageType);
              }}
            >
              {TYPES.map((option) => (
                <Select.Option key={option} value={option}>
                  {t(`supporterrand:messages.type.${option}`)}
                </Select.Option>
              ))}
            </Select>
          </FormControl>
        </div>
        <FormControl id={`${id}-typed`} className="w-full">
          <FormLabel>{t(email ? 'supporterrand:messages.add_email' : 'supporterrand:messages.add_phone')}</FormLabel>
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
                add(typed, 'typed');
              }}
            />
            <Button
              variant="secondary"
              disabled={!typed.trim()}
              onClick={() => {
                add(typed, 'typed');
              }}
            >
              {t('supporterrand:messages.add')}
            </Button>
          </div>
        </FormControl>
        <div className="flex flex-col gap-8">
          {/* No recipients is said as the filters say they have nothing, not as a heading. */}
          <p className={recipients.length > 0 ? 'm-0 text-label-medium' : 'm-0 italic text-dark-secondary'}>
            {t('supporterrand:messages.recipients', { count: recipients.length })}
          </p>
          {recipients.length > 0 ?
            <ul
              aria-label={t('supporterrand:messages.recipient_list')}
              className="list-none m-0 p-0 flex flex-wrap gap-8"
            >
              {recipients.map((recipient) => (
                <li key={recipient}>
                  <Chip
                    aria-label={t('supporterrand:messages.remove_recipient', { recipient })}
                    onClick={() => {
                      setRecipients((current) => current.filter((other) => other !== recipient));
                    }}
                  >
                    {recipient}
                  </Chip>
                </li>
              ))}
            </ul>
          : null}
          {recipientError ?
            <p role="alert" className="m-0 text-small text-error-text-primary">
              {recipientError}
            </p>
          : null}
        </div>
        {email ?
          <FormControl id={`${id}-subject`} className="w-full" required invalid={!!errors.subject}>
            <FormLabel>{t('supporterrand:messages.subject')}</FormLabel>
            <Input
              maxLength={subjectMaxLength(errandNumber)}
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
        {email && errandFiles.length > 0 ?
          <fieldset className="m-0 p-0 border-0 flex flex-col gap-8">
            <legend className="text-label-medium mb-8 p-0">{t('supporterrand:messages.errand_attachments')}</legend>
            {errandFiles.map((attachment) =>
              attachment.id ?
                <Checkbox key={attachment.id} value={attachment.id} {...register('attachmentIds')}>
                  {attachment.fileName}
                  {attachment.purpose ?
                    <span className="text-dark-secondary"> ({purposeLabel(attachment.purpose)})</span>
                  : null}
                </Checkbox>
              : null
            )}
          </fieldset>
        : null}
        {email ?
          <>
            <MeasureFilesField {...fieldProps} saving={sending} onDownload={() => undefined} />
            {tooManyFiles ?
              <p role="alert" className="m-0 text-small text-error-text-primary">
                {t('supporterrand:messages.too_many_files', { max: MAX_MESSAGE_FILES })}
              </p>
            : null}
          </>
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
