'use client';

import { EnrichedSupportErrand, SupportErrandAttachment } from '@data-contracts/backend/data-contracts';
import { useSnackbar } from '@sk-web-gui/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { isClosedErrand } from '../../../../config/supportmanagement';
import { useAdmins } from '../../../admins/use-admins';
import { downloadAttachment } from '../../attachments/download-attachment';
import AddButton from '../../details/shared/add-button.component';
import { isDone, StoredMeasure, todosOf } from '../../measures/measure-helpers';
import MeasureModal from '../../measures/measure-modal.component';
import { useMeasureActions } from '../../measures/use-measure-actions';
import RemoveModal from '../../shared/remove-modal.component';
import SidebarSection from '../sidebar-section.component';
import TodoItem from './todo-item.component';

type Dialog = { action: 'add' } | { action: 'edit' | 'remove'; todo: StoredMeasure };

/** "Att göra" in the errand sidebar: the handlers' own to-dos on the errand. Anyone may change them on an open errand. */
const ErrandTodos = ({ errand }: { errand?: EnrichedSupportErrand }) => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const admins = useAdmins();
  const actions = useMeasureActions();
  const [dialog, setDialog] = useState<Dialog>();

  const todos = todosOf(errand);
  const editable = !!errand?.id && !isClosedErrand(errand.status);
  const nameOf = (username?: string) =>
    username ? (admins?.find((admin) => admin.username === username)?.displayName ?? username) : undefined;

  const close = () => {
    setDialog(undefined);
  };
  const closeIfDone = async (outcome: Promise<string>) => {
    if ((await outcome) !== 'failed') close();
  };

  const download = (attachment: SupportErrandAttachment) => {
    const name = attachment.fileName ?? t('supporterrand:attachments.unnamed');
    if (!errand?.id || !attachment.id) return;
    downloadAttachment(errand.id, attachment.id, name).catch((error: unknown) => {
      console.error('Failed to download the attachment.', error);
      toast({ status: 'error', message: t('supporterrand:attachments.download_failed', { name }) });
    });
  };

  const itemActions =
    editable ?
      {
        saving: actions.saving,
        onToggle: (todo: StoredMeasure) => void actions.toggle(todo),
        onEdit: (todo: StoredMeasure) => {
          setDialog({ action: 'edit', todo });
        },
        onRemove: (todo: StoredMeasure) => {
          setDialog({ action: 'remove', todo });
        },
      }
    : undefined;

  return (
    <SidebarSection
      title={t('supporterrand:sidebar.todos')}
      count={todos.filter((todo) => !isDone(todo)).length}
      action={
        editable ?
          <AddButton
            label={t('supporterrand:todos.add_title')}
            onClick={() => {
              setDialog({ action: 'add' });
            }}
          />
        : null
      }
      dialogs={
        <>
          {dialog?.action === 'add' || dialog?.action === 'edit' ?
            <MeasureModal
              measure={dialog.action === 'edit' ? dialog.todo : undefined}
              planning={{ defaultResponsible: errand?.assignedUserId, admins, onDownload: download }}
              saving={actions.saving}
              onSave={(draft, files) =>
                void closeIfDone(
                  dialog.action === 'edit' ? actions.change(dialog.todo, draft, files) : actions.add(draft, files)
                )
              }
              onClose={close}
            />
          : null}
          {dialog?.action === 'remove' ?
            <RemoveModal
              title={t('supporterrand:todos.remove_title')}
              question={t('supporterrand:todos.remove_question', { title: dialog.todo.title ?? '' })}
              removeLabel={t('supporterrand:todos.remove')}
              saving={actions.saving}
              onRemove={() => void closeIfDone(actions.remove(dialog.todo))}
              onClose={close}
            />
          : null}
        </>
      }
    >
      {todos.length > 0 ?
        <ul aria-label={t('supporterrand:sidebar.todos')} className="list-none m-0 p-0">
          {todos.map((todo) => (
            <TodoItem key={todo.id} todo={todo} responsibleName={nameOf(todo.responsibleUser)} actions={itemActions} />
          ))}
        </ul>
      : <p className="m-0 italic text-dark-secondary">{t('supporterrand:todos.empty')}</p>}
    </SidebarSection>
  );
};

export default ErrandTodos;
