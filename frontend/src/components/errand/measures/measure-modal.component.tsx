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

import { Admin } from '../../admins/use-admins';
import { fileProblem, MAX_ATTACHMENT_MEGABYTES } from '../attachments/attachment-helpers';
import MeasureFilesField, { PendingMeasureFile } from './measure-files-field.component';
import { emptyMeasureDraft, MeasureDraft, MeasureKind, StoredMeasure, toMeasureDraft } from './measure-helpers';
import { MeasureFiles } from './use-measure-actions';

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

interface MeasureModalProps {
  kind?: MeasureKind;
  /** Left out to add one. */
  measure?: StoredMeasure;
  /** Left out for an action for the customer, which has only a title and a description. */
  planning?: TodoPlanning;
  /** Saves what the handler entered; the dialog stays open meanwhile, and closes when it is done. */
  onSave: (draft: MeasureDraft, files: MeasureFiles) => void;
  saving: boolean;
  onClose: () => void;
}

/** Adds a to-do or an action for the customer, or edits one. A to-do also has a due date, a responsible handler and files. */
const MeasureModal = ({ kind = 'todos', measure, planning, onSave, saving, onClose }: MeasureModalProps) => {
  const { t } = useTranslation();
  const {
    control,
    register,
    handleSubmit,
    formState: { errors },
  } = useForm<MeasureDraft>({
    defaultValues: measure ? toMeasureDraft(measure) : emptyMeasureDraft(planning?.defaultResponsible),
  });
  const [added, setAdded] = useState<PendingMeasureFile[]>([]);
  const [removedIds, setRemovedIds] = useState<string[]>([]);
  const [rejected, setRejected] = useState<string[]>([]);
  const nextKey = useRef(0);

  // SupportManagement cannot take a due date away, so one that is set can be changed but not emptied.
  const keepsDueDate = !!measure?.dueAt;
  const kept = (measure?.attachments ?? []).filter(({ id }) => id && !removedIds.includes(id));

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
      label={t(measure ? `supporterrand:${kind}.edit_title` : `supporterrand:${kind}.add_title`)}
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
            <MeasureFilesField
              kept={kept}
              added={added}
              rejected={rejected}
              saving={saving}
              onDownload={planning.onDownload}
              onFiles={addFiles}
              onRemoveKept={(id) => {
                setRemovedIds((current) => [...current, id]);
              }}
              onRemoveAdded={(key) => {
                setAdded((current) => current.filter((pending) => pending.key !== key));
              }}
            />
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
          {measure ? t('common:save') : t(`supporterrand:${kind}.add`)}
        </Button>
      </Modal.Footer>
    </Modal>
  );
};

export default MeasureModal;
