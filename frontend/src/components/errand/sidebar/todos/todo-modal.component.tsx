'use client';

import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import {
  Button,
  DatePicker,
  FormControl,
  FormErrorMessage,
  FormHelperText,
  FormLabel,
  Input,
  Modal,
  Select,
  Textarea,
} from '@sk-web-gui/react';
import { useRef, useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import { useTranslation } from 'react-i18next';

import { Admin } from '../../../admins/use-admins';
import AttachmentDropZone from '../../attachments/attachment-drop-zone.component';
import { fileProblem, MAX_ATTACHMENT_MEGABYTES } from '../../attachments/attachment-helpers';
import AttachmentItem from '../../attachments/attachment-item.component';
import PendingFileItem from '../../attachments/pending-file-item.component';
import { emptyTodoDraft, MeasureKind, StoredTodo, TodoDraft, toTodoDraft } from './todo-helpers';
import { TodoFiles } from './use-todo-actions';

// Kept in step with the backend's NewSupportMeasureInput (backend/src/dtos/supportmanagement/support-measure.input.ts).
const TITLE_MAX_LENGTH = 255;
const DESCRIPTION_MAX_LENGTH = 3000;

/** A to-do's due date, responsible handler and files. */
interface TodoPlanning {
  /** Chosen as responsible for a new to-do: the errand's handler. */
  defaultResponsible?: string;
  /** The handlers to choose from; undefined while they are fetched. */
  admins?: readonly Admin[];
  onDownload: (attachment: SupportErrandAttachment) => void;
}

interface TodoModalProps {
  kind?: MeasureKind;
  /** Left out to add one. */
  todo?: StoredTodo;
  /** Left out for an action for the customer, which has only a title and a description. */
  planning?: TodoPlanning;
  /** Saves what the handler entered; the dialog stays open meanwhile, and closes when it is done. */
  onSave: (draft: TodoDraft, files: TodoFiles) => void;
  saving: boolean;
  onClose: () => void;
}

interface PendingFile {
  key: string;
  file: File;
}

/** Adds a to-do or edits one: what is to be done, by when and by whom, and files that go with it. */
const TodoModal = ({ kind = 'todos', todo, planning, onSave, saving, onClose }: TodoModalProps) => {
  const { t } = useTranslation();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<TodoDraft>({ defaultValues: todo ? toTodoDraft(todo) : emptyTodoDraft(planning?.defaultResponsible) });
  const [added, setAdded] = useState<PendingFile[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const nextKey = useRef(0);

  // SupportManagement cannot take a due date away, so one that is set can be changed but not emptied.
  const keepsDueDate = !!todo?.dueAt;
  const kept = (todo?.attachments ?? []).filter(({ id }) => id && !removedIds.includes(id));

  const addFiles = (picked: File[]) => {
    const accepted: PendingFile[] = [];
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
      label={t(todo ? `supporterrand:${kind}.edit_title` : `supporterrand:${kind}.add_title`)}
      className="w-[64rem] max-w-full"
    >
      <Modal.Content className="flex flex-col gap-24">
        <FormControl id="todo-title" className="w-full" required invalid={!!errors.title}>
          <FormLabel>{t('supporterrand:todos.title')}</FormLabel>
          <Input
            maxLength={TITLE_MAX_LENGTH}
            {...register('title', { validate: (value) => !!value.trim() || t('supporterrand:todos.title_required') })}
          />
          {errors.title ?
            <FormErrorMessage>{errors.title.message}</FormErrorMessage>
          : null}
        </FormControl>
        <FormControl id="todo-description" className="w-full">
          <FormLabel>{t('supporterrand:todos.description')}</FormLabel>
          <Textarea className="w-full" rows={4} maxLength={DESCRIPTION_MAX_LENGTH} {...register('description')} />
        </FormControl>
        {planning ?
          <>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-16">
              <FormControl id="todo-due-date" className="w-full" required={keepsDueDate} invalid={!!errors.dueDate}>
                <FormLabel>{t('supporterrand:todos.due_date')}</FormLabel>
                <DatePicker
                  type="date"
                  {...register('dueDate', {
                    validate: (value) => !keepsDueDate || !!value || t('supporterrand:todos.due_date_kept'),
                  })}
                />
                {errors.dueDate ?
                  <FormErrorMessage>{errors.dueDate.message}</FormErrorMessage>
                : null}
              </FormControl>
              <FormControl id="todo-responsible" className="w-full">
                <FormLabel>{t('supporterrand:todos.responsible')}</FormLabel>
                {/* Controlled, so the handler chosen beforehand stays chosen while the handlers are fetched. */}
                <Controller
                  control={control}
                  name="responsibleUser"
                  render={({ field }) => (
                    <Select className="w-full" disabled={!planning.admins?.length} {...field}>
                      <Select.Option value="">{t('supporterrand:todos.no_responsible')}</Select.Option>
                      {(planning.admins ?? []).map((admin) => (
                        <Select.Option key={admin.username} value={admin.username}>
                          {admin.displayName}
                        </Select.Option>
                      ))}
                    </Select>
                  )}
                />
                {planning.admins?.length === 0 ?
                  <FormHelperText>{t('supporterrand:assign_errand.no_admins')}</FormHelperText>
                : null}
              </FormControl>
            </div>
            <fieldset className="m-0 p-0 border-0 min-w-0 flex flex-col gap-12">
              <legend className="p-0 mb-8 text-label-medium">{t('supporterrand:todos.attachments')}</legend>
              {kept.length > 0 ?
                <ul aria-label={t('supporterrand:todos.attachments')} className="list-none m-0 p-0">
                  {kept.map((attachment) => (
                    <AttachmentItem
                      key={attachment.id}
                      attachment={attachment}
                      actions={{
                        onDownload: planning.onDownload,
                        onRemove: ({ id }) => {
                          if (id) setRemovedIds((current) => [...current, id]);
                        },
                      }}
                    />
                  ))}
                </ul>
              : null}
              {added.length > 0 ?
                <ul
                  aria-label={t('supporterrand:attachments.selected', { count: added.length })}
                  className="list-none m-0 p-0"
                >
                  {added.map(({ key, file }) => (
                    <PendingFileItem
                      key={key}
                      file={file}
                      disabled={saving}
                      onRemove={() => {
                        setAdded((current) => current.filter((pending) => pending.key !== key));
                      }}
                    />
                  ))}
                </ul>
              : null}
              <AttachmentDropZone onFiles={addFiles} disabled={saving} />
              {rejected.length > 0 ?
                <ul role="alert" className="m-0 pl-20 text-error-text-primary text-small">
                  {rejected.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              : null}
            </fieldset>
          </>
        : null}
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
          {todo ? t('common:save') : t(`supporterrand:${kind}.add`)}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default TodoModal;
