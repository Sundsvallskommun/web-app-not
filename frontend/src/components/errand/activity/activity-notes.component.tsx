'use client';

import FilterMenu from '@components/errand-list/filter-menu.component';
import { SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { Button, Pagination, Spinner, useSnackbar } from '@sk-web-gui/react';
import { useErrandStore, useMetadataStore, useNotesStore } from '@stores/index';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../config/supportmanagement';
import { useAdmins } from '../../admins/use-admins';
import { downloadAttachment } from '../attachments/download-attachment';
import RemoveModal from '../details/shared/remove-modal.component';
import { MeasureFiles } from '../measures/use-measure-actions';
import { isStoredNote, noteCategoryChoices, noteCategoryLabel, NoteDraft, StoredNote } from './notes/note-helpers';
import NoteItem from './notes/note-item.component';
import NoteModal from './notes/note-modal.component';
import { useNoteActions } from './notes/use-note-actions';

/** `conflict`: the last save of the note was refused, as someone else had changed it. */
type Dialog =
  { action: 'add' } | { action: 'edit'; note: StoredNote; conflict?: boolean } | { action: 'remove'; note: StoredNote };

const PAGE_SIZE = 10;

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
  const [page, setPage] = useState(1);

  const editable = !!errandId && !isClosedErrand(errandStatus);
  const notes = notesState.status === 'loaded' ? notesState.notes.filter(isStoredNote) : [];
  const shown =
    shownCategories.length > 0 ? notes.filter(({ category }) => category && shownCategories.includes(category)) : notes;
  const pages = Math.max(1, Math.ceil(shown.length / PAGE_SIZE));
  // A smaller list, after a removal or a filter, must not leave the list on a page that is gone.
  const activePage = Math.min(page, pages);
  const pageNotes = shown.slice((activePage - 1) * PAGE_SIZE, activePage * PAGE_SIZE);
  const nameOf = (username?: string) =>
    admins?.find((admin) => admin.username === username)?.displayName ?? username ?? '';

  // The note being edited as read last, gone when someone else has removed it.
  const editedNow = dialog?.action === 'edit' ? notes.find(({ id }) => id === dialog.note.id) : undefined;
  const editConflict = (() => {
    if (dialog?.action !== 'edit') return undefined;
    if (notesState.status === 'loaded' && !editedNow) return 'removed';
    return dialog.conflict ? 'changed' : undefined;
  })();

  const close = () => {
    setDialog(undefined);
  };
  const closeIfDone = async (outcome: Promise<string>) => {
    if ((await outcome) !== 'failed') close();
  };
  const addNote = async (draft: NoteDraft, files: MeasureFiles) => {
    if ((await actions.add(draft, files)) === 'failed') return;
    close();
    setPage(1); // the newest first, so the note added is on the first page
  };
  /** Stays open on a conflict, keeping what the handler wrote; saving again writes over the version read since. */
  const changeNote = async (note: StoredNote, draft: NoteDraft, files: MeasureFiles, conflict?: boolean) => {
    const outcome = await actions.change(note, draft, files, conflict ? editedNow?.version : undefined);
    if (outcome === 'saved') close();
    else if (outcome === 'conflict') setDialog({ action: 'edit', note, conflict: true });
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
      <>
        <ul aria-label={t('supporterrand:activity.tabs.notes')} className="list-none m-0 p-0">
          {pageNotes.map((note) => (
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
        {pages > 1 ?
          <Pagination
            className="mt-16"
            showFirst
            showLast
            pagesBefore={1}
            pagesAfter={1}
            showConstantPages
            fitContainer
            pages={pages}
            activePage={activePage}
            changePage={setPage}
          />
        : null}
      </>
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
          onChange={(categoryNames) => {
            setShownCategories(categoryNames);
            setPage(1);
          }}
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
          conflict={editConflict}
          onSave={(draft, files) =>
            void (dialog.action === 'edit' ?
              changeNote(dialog.note, draft, files, dialog.conflict)
            : addNote(draft, files))
          }
          onClose={close}
        />
      : null}
      {dialog?.action === 'remove' ?
        <RemoveModal
          title={t('supporterrand:notes.remove_title')}
          question={t('supporterrand:notes.remove_question', { title: dialog.note.subject ?? '' })}
          removeLabel={t('supporterrand:notes.remove')}
          saving={actions.saving}
          onRemove={() => void closeIfDone(actions.remove(dialog.note))}
          onClose={close}
        />
      : null}
    </div>
  );
};

export default ActivityNotes;
