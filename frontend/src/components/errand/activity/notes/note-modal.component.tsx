'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import {
  Button,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  Input,
  Modal,
  Select,
  Textarea,
} from '@sk-web-gui/react';
import { useMetadataStore } from '@stores/index';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import MeasureFilesField from '../../measures/measure-files-field.component';
import { MeasureFiles } from '../../measures/use-measure-actions';
import { usePendingFiles } from '../../measures/use-pending-files';
import { emptyNoteDraft, noteCategoryChoices, NoteDraft, StoredNote, toNoteDraft } from './note-helpers';

// Kept in step with the backend's NewSupportNoteInput (backend/src/dtos/supportmanagement/support-note.input.ts).
const SHORT_TEXT_MAX_LENGTH = 255;

interface NoteModalProps {
  /** Left out to add one. */
  note?: StoredNote;
  onDownload: (attachment: SupportErrandAttachment) => void;
  /** Saves what the handler entered; the dialog stays open meanwhile, and closes when it is done. */
  onSave: (draft: NoteDraft, files: MeasureFiles) => void;
  saving: boolean;
  /**
   * Someone else got there first: `changed` the note since it was opened, so saving again writes over them, or
   * `removed` it, so it can't be saved. What the handler wrote stays, either way.
   */
  conflict?: 'changed' | 'removed';
  onClose: () => void;
}

/** Adds a note or edits one: its type, subject, participants, text and files. */
const NoteModal = ({ note, onDownload, onSave, saving, conflict, onClose }: NoteModalProps) => {
  const { t } = useTranslation();
  const categories = useMetadataStore((store) => store.supportMetadata?.noteCategories);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NoteDraft>({ defaultValues: note ? toNoteDraft(note) : emptyNoteDraft() });
  const { fieldProps, files } = usePendingFiles(note?.attachments);

  const choices = noteCategoryChoices(categories, note?.category);
  const required = (message: string) => (value: string) => !!value.trim() || message;

  const submit = handleSubmit((draft) => {
    onSave(draft, files);
  });

  return (
    <Modal
      show
      onClose={saving ? undefined : onClose}
      label={t(note ? 'supporterrand:notes.edit_title' : 'supporterrand:notes.add_title')}
      className="w-[64rem] max-w-full"
    >
      <Modal.Content className="flex flex-col gap-24">
        {conflict ?
          <p role="alert" className="m-0 text-error-text-primary">
            {t(`supporterrand:notes.conflict_${conflict}`)}
          </p>
        : null}
        <FormControl id="note-category" className="w-full" required invalid={!!errors.category}>
          <FormLabel>{t('supporterrand:notes.category')}</FormLabel>
          <Select
            className="w-full"
            {...register('category', { validate: required(t('supporterrand:notes.category_required')) })}
          >
            <Select.Option value="">{t('supporterrand:notes.choose_category')}</Select.Option>
            {choices.map(({ name, displayName }) => (
              <Select.Option key={name} value={name}>
                {displayName ?? name}
              </Select.Option>
            ))}
          </Select>
          {errors.category ?
            <FormErrorMessage>{errors.category.message}</FormErrorMessage>
          : null}
        </FormControl>
        <FormControl id="note-subject" className="w-full" required invalid={!!errors.subject}>
          <FormLabel>{t('supporterrand:notes.subject')}</FormLabel>
          <Input
            maxLength={SHORT_TEXT_MAX_LENGTH}
            {...register('subject', { validate: required(t('supporterrand:notes.subject_required')) })}
          />
          {errors.subject ?
            <FormErrorMessage>{errors.subject.message}</FormErrorMessage>
          : null}
        </FormControl>
        <FormControl id="note-participants" className="w-full">
          <FormLabel>{t('supporterrand:notes.participants')}</FormLabel>
          <Input placeholder={t('supporterrand:notes.participants_placeholder')} {...register('participants')} />
          <FormHelperText>{t('supporterrand:notes.participants_help')}</FormHelperText>
        </FormControl>
        <FormControl id="note-body" className="w-full" required invalid={!!errors.body}>
          <FormLabel>{t('supporterrand:notes.body')}</FormLabel>
          <Textarea
            className="w-full"
            rows={6}
            placeholder={t('supporterrand:notes.body_placeholder')}
            {...register('body', { validate: required(t('supporterrand:notes.body_required')) })}
          />
          {errors.body ?
            <FormErrorMessage>{errors.body.message}</FormErrorMessage>
          : null}
        </FormControl>
        <MeasureFilesField {...fieldProps} saving={saving} onDownload={onDownload} />
      </Modal.Content>
      <Modal.Footer>
        <Button variant="secondary" onClick={onClose} disabled={saving}>
          {t('common:cancel')}
        </Button>
        <Button
          variant="primary"
          color="vattjom"
          loading={saving}
          loadingText={t('common:saving')}
          disabled={conflict === 'removed'}
          onClick={() => void submit()}
        >
          {note ? t('common:save') : t('supporterrand:notes.add')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default NoteModal;
