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
import { useRef, useState } from 'react';
import { useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { fileProblem, MAX_ATTACHMENT_MEGABYTES } from '../../attachments/attachment-helpers';
import MeasureFilesField, { PendingMeasureFile } from '../../measures/measure-files-field.component';
import { MeasureFiles } from '../../measures/use-measure-actions';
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
  onClose: () => void;
}

/** Adds a note or edits one: its type, subject, participants, text and files. */
const NoteModal = ({ note, onDownload, onSave, saving, onClose }: NoteModalProps) => {
  const { t } = useTranslation();
  const categories = useMetadataStore((store) => store.supportMetadata?.noteCategories);
  const {
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<NoteDraft>({ defaultValues: note ? toNoteDraft(note) : emptyNoteDraft() });
  const [added, setAdded] = useState<PendingMeasureFile[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const nextKey = useRef(0);

  const choices = noteCategoryChoices(categories, note?.category);
  const kept = (note?.attachments ?? []).filter(({ id }) => id && !removedIds.includes(id));
  const required = (message: string) => (value: string) => !!value.trim() || message;

  const addFiles = (picked: File[]) => {
    const accepted: PendingMeasureFile[] = [];
    const problems: string[] = [];
    for (const file of picked) {
      const problem = fileProblem(file);
      if (problem)
        problems.push(
          t(`supporterrand:attachments.rejected.${problem}`, { name: file.name, max: MAX_ATTACHMENT_MEGABYTES })
        );
      else accepted.push({ key: String(nextKey.current++), file });
    }
    setRejected(problems);
    setAdded((current) => [...current, ...accepted]);
  };

  const submit = handleSubmit((draft) => {
    onSave(draft, { added: added.map(({ file }) => file), removedIds });
  });

  return (
    <Modal
      show
      onClose={saving ? undefined : onClose}
      label={t(note ? 'supporterrand:notes.edit_title' : 'supporterrand:notes.add_title')}
      className="w-[64rem] max-w-full"
    >
      <Modal.Content className="flex flex-col gap-24">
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
        <MeasureFilesField
          kept={kept}
          added={added}
          rejected={rejected}
          saving={saving}
          onDownload={onDownload}
          onFiles={addFiles}
          onRemoveKept={(id) => {
            setRemovedIds((current) => [...current, id]);
          }}
          onRemoveAdded={(key) => {
            setAdded((current) => current.filter((pending) => pending.key !== key));
          }}
        />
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
          onClick={() => void submit()}
        >
          {note ? t('common:save') : t('supporterrand:notes.add')}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default NoteModal;
