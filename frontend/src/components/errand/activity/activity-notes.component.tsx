'use client';

import FilterMenu from '@components/errand-list/filter-menu.component';
import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Button, Spinner, useSnackbar } from '@sk-web-gui/react';
import { useErrandStore, useMetadataStore, useNotesStore } from '@stores/index';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { useAdmins } from '../../admins/use-admins';
import { downloadAttachment } from '../attachments/download-attachment';
import RemoveMeasureModal from '../measures/remove-measure-modal.component';
import { isStoredNote, noteCategoryChoices, noteCategoryLabel, StoredNote } from './notes/note-helpers';
import NoteItem from './notes/note-item.component';
import NoteModal from './notes/note-modal.component';
import { useNoteActions } from './notes/use-note-actions';

type Dialog = { action: 'add' } | { action: 'edit' | 'remove'; note: StoredNote };

/** "Anteckningar": the handlers' notes on the errand, newest first. Anyone may change them on an open errand. */
const ActivityNotes = () => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const errandId = useErrandStore((store) => store.errand?.id) ?? '';
  const errandStatus = useErrandStore((store) => store.errand?.status);
  const notesState = useNotesStore((store) => store.notes);
  const categories = useMetadataStore((store) => store.supportMetadata?.noteCategories);
  const admins = useAdmins();
  const actions = useNoteActions(errandId);
  const [shownCategories, setShownCategories] = useState<string[]>([]);
  const [dialog, setDialog] = useState<Dialog>();

  const editable = !!errandId && !isClosedErrand(errandStatus);
  const notes = notesState.status === 'loaded' ? notesState.notes.filter(isStoredNote) : [];
  const shown =
    shownCategories.length > 0 ? notes.filter(({ category }) => category && shownCategories.includes(category)) : notes;
  const nameOf = (username?: string) =>
    admins?.find((admin) => admin.username === username)?.displayName ?? username ?? '';

  const close = () => {
    setDialog(undefined);
  };
  const closeIfDone = async (outcome: Promise<string>) => {
    if ((await outcome) !== 'failed') close();
  };

  const download = (attachment: SupportErrandAttachment) => {
    const name = attachment.fileName ?? t('supporterrand:attachments.unnamed');
    if (!errandId || !attachment.id) return;
    downloadAttachment(errandId, attachment.id, name).catch((error: unknown) => {
      console.error('Failed to download the attachment.', error);
      toast({ status: 'error', message: t('supporterrand:attachments.download_failed', { name }) });
    });
  };

  const itemActions =
    editable ?
      {
        onEdit: (note: StoredNote) => {
          setDialog({ action: 'edit', note });
        },
        onRemove: (note: StoredNote) => {
          setDialog({ action: 'remove', note });
        },
      }
    : undefined;

  const listContent = () => {
    if (notesState.status === 'loading')
      return <Spinner className="my-16" aria-label={t('supporterrand:notes.loading')} />;
    if (notesState.status === 'failed')
      return <p className="my-16 text-error-text-primary">{t('supporterrand:notes.load_failed')}</p>;
    if (shown.length === 0) return <p className="my-16 italic text-dark-secondary">{t('supporterrand:notes.empty')}</p>;
    return (
      <ul aria-label={t('supporterrand:activity.tabs.notes')} className="list-none m-0 p-0">
        {shown.map((note) => (
          <NoteItem
            key={note.id}
            note={note}
            authorName={nameOf(note.createdBy)}
            categoryLabel={noteCategoryLabel(categories, note.category)}
            onDownload={download}
            actions={itemActions}
          />
        ))}
      </ul>
    );
  };

  return (
    <div className="flex flex-col pt-16">
      <div className="flex items-center gap-16 pb-12 border-b-1 border-divider">
        <FilterMenu
          label={t('supporterrand:notes.category')}
          options={noteCategoryChoices(categories).map(({ name, displayName }) => ({
            value: name ?? '',
            label: displayName ?? name ?? '',
          }))}
          selected={shownCategories}
          onChange={setShownCategories}
        />
        {editable ?
          <Button
            className="ml-auto"
            size="md"
            variant="secondary"
            leftIcon={<Plus />}
            onClick={() => {
              setDialog({ action: 'add' });
            }}
          >
            {t('supporterrand:notes.new')}
          </Button>
        : null}
      </div>
      {listContent()}
      {dialog?.action === 'add' || dialog?.action === 'edit' ?
        <NoteModal
          note={dialog.action === 'edit' ? dialog.note : undefined}
          onDownload={download}
          saving={actions.saving}
          onSave={(draft, files) =>
            void closeIfDone(
              dialog.action === 'edit' ? actions.change(dialog.note, draft, files) : actions.add(draft, files)
            )
          }
          onClose={close}
        />
      : null}
      {dialog?.action === 'remove' ?
        <RemoveMeasureModal
          kind="notes"
          title={dialog.note.subject ?? ''}
          saving={actions.saving}
          onRemove={() => void closeIfDone(actions.remove(dialog.note))}
          onClose={close}
        />
      : null}
    </div>
  );
};

export default ActivityNotes;
