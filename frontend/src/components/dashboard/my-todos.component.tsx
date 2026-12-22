'use client';

import { useAdmins } from '@components/admins/use-admins';
import { downloadAttachment } from '@components/errand/attachments/download-attachment';
import ErrandCard from '@components/errand/errand-card.component';
import { StoredMeasure } from '@components/errand/measures/measure-helpers';
import MeasureModal from '@components/errand/measures/measure-modal.component';
import RemoveModal from '@components/errand/shared/remove-modal.component';
import TodoItem from '@components/errand/sidebar/todos/todo-item.component';
import { SupportErrandAttachment, SupportTodo } from '@data-contracts/backend/data-contracts';
import { getSupportMeasures } from '@services/supportmanagement/support-measure-service';
import { Button, Spinner, useSnackbar } from '@sk-web-gui/react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { groupTodos, TODO_GROUPS, TodoGroup } from './todo-groups';
import TodoMeta from './todo-meta.component';
import { useMyTodos } from './use-my-todos';
import { useTodoWrites } from './use-todo-writes';

const SHOWN_PER_GROUP = 3;

type StoredTodo = SupportTodo & { measure: StoredMeasure };

interface Dialog {
  action: 'edit' | 'remove';
  todo: StoredTodo;
}

const isStored = (todo: SupportTodo): todo is StoredTodo => !!todo.measure.id;

/**
 * The to-do with its files, which the errand list leaves out: read from its errand's measures, or as listed when they
 * cannot be read, so it can still be edited.
 */
const withFiles = async (todo: StoredTodo): Promise<StoredTodo> => {
  try {
    const measure = (await getSupportMeasures(todo.errandId)).find(({ id }) => id === todo.measure.id);
    return measure ? { ...todo, measure: { ...measure, id: todo.measure.id } } : todo;
  } catch (error) {
    console.error('Failed to read the files of the to-do.', error);
    return todo;
  }
};

/** "Att göra" on Mitt arbete: the to-dos I am responsible for on any open errand, by when they are due. */
const MyTodos = () => {
  const { t } = useTranslation();
  const toast = useSnackbar();
  const router = useRouter();
  const admins = useAdmins();
  const { todos, reload, setErrandVersion } = useMyTodos();
  const writes = useTodoWrites({ onVersion: setErrandVersion, onWritten: reload });
  const [dialog, setDialog] = useState<Dialog>();
  const [expanded, setExpanded] = useState<TodoGroup[]>([]);

  const close = () => {
    setDialog(undefined);
  };
  const closeIfDone = async (outcome: Promise<string>) => {
    if ((await outcome) === 'done') close();
  };

  const download = (errandId: string) => (attachment: SupportErrandAttachment) => {
    const name = attachment.fileName ?? t('supporterrand:attachments.unnamed');
    if (!attachment.id) return;
    downloadAttachment(errandId, attachment.id, name).catch((error: unknown) => {
      console.error('Failed to download the attachment.', error);
      toast({ status: 'error', message: t('supporterrand:attachments.download_failed', { name }) });
    });
  };

  const actionsFor = (todo: StoredTodo) => ({
    saving: writes.saving,
    onToggle: () => void writes.complete(todo, todo.measure),
    ...(todo.errandNumber && {
      onOpen: () => {
        router.push(`/arende/${encodeURIComponent(todo.errandNumber ?? '')}`);
      },
    }),
    onEdit: () => {
      void withFiles(todo).then((read) => {
        setDialog({ action: 'edit', todo: read });
      });
    },
    onRemove: () => {
      setDialog({ action: 'remove', todo });
    },
  });

  const content = () => {
    if (todos.state === 'loading') return <Spinner size={4} />;
    if (todos.state === 'failed') return <p className="m-0">{t('dashboard:todos.failed')}</p>;
    const groups = groupTodos(todos.todos.filter(isStored));
    return TODO_GROUPS.map((group) => {
      const all = groups[group];
      const shown = expanded.includes(group) ? all : all.slice(0, SHOWN_PER_GROUP);
      return (
        <section key={group} className="flex flex-col gap-8">
          <h3 className="font-sans text-large font-normal mb-0">{t(`dashboard:todos.groups.${group}`)}</h3>
          {all.length > 0 ?
            <ul aria-label={t(`dashboard:todos.groups.${group}`)} className="list-none m-0 p-0">
              {shown.map((todo) => (
                <TodoItem
                  key={todo.measure.id}
                  todo={todo.measure}
                  meta={<TodoMeta todo={todo} group={group} />}
                  actions={actionsFor(todo)}
                />
              ))}
            </ul>
          : <p className="m-0 italic text-dark-secondary">{t(`dashboard:todos.empty.${group}`)}</p>}
          {shown.length < all.length ?
            <div>
              <Button
                variant="tertiary"
                size="sm"
                onClick={() => {
                  setExpanded((current) => [...current, group]);
                }}
              >
                {t('dashboard:todos.show_all', { count: all.length })}
              </Button>
            </div>
          : null}
        </section>
      );
    });
  };

  const dialogs = () => (
    <>
      {dialog?.action === 'edit' ?
        <MeasureModal
          measure={dialog.todo.measure}
          planning={{ admins, onDownload: download(dialog.todo.errandId) }}
          saving={writes.saving}
          onSave={(draft, files) => void closeIfDone(writes.change(dialog.todo, dialog.todo.measure, draft, files))}
          onClose={close}
        />
      : null}
      {dialog?.action === 'remove' ?
        <RemoveModal
          title={t('supporterrand:todos.remove_title')}
          question={t('supporterrand:todos.remove_question', { title: dialog.todo.measure.title ?? '' })}
          removeLabel={t('supporterrand:todos.remove')}
          saving={writes.saving}
          onRemove={() => void closeIfDone(writes.remove(dialog.todo, dialog.todo.measure))}
          onClose={close}
        />
      : null}
    </>
  );

  return (
    <ErrandCard title={t('dashboard:todos.title')} dialogs={dialogs()}>
      <div className="flex flex-col gap-32">{content()}</div>
    </ErrandCard>
  );
};

export default MyTodos;
