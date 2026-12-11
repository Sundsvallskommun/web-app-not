'use client';

import { Checkbox } from '@sk-web-gui/react';
import { Pencil, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import ItemMenu from '../../details/shared/item-menu.component';
import { isDone, StoredMeasure, todoDate } from '../../measures/measure-helpers';

interface TodoItemProps {
  todo: StoredMeasure;
  /** The responsible handler's name, or their username while the names are fetched. */
  responsibleName?: string;
  /** Left out on a closed errand, whose to-dos cannot be changed. */
  actions?: {
    /** A to-do write is on its way; ticking waits for it. */
    saving: boolean;
    onToggle: (todo: StoredMeasure) => void;
    onEdit: (todo: StoredMeasure) => void;
    onRemove: (todo: StoredMeasure) => void;
  };
}

/** One to-do: ticked off when done, with when it is due and who is to do it. */
const TodoItem = ({ todo, responsibleName, actions }: TodoItemProps) => {
  const { t } = useTranslation();
  const title = todo.title ?? '';
  const date = todoDate(todo);
  const details = [
    date ? t(`supporterrand:todos.${date.kind}`, { date: date.date }) : undefined,
    responsibleName,
  ].filter(Boolean);
  return (
    <li className="flex items-start gap-8 py-8">
      <div className="grow min-w-0 flex flex-col gap-4 break-words">
        <Checkbox
          checked={isDone(todo)}
          disabled={!actions || actions.saving}
          onChange={() => {
            actions?.onToggle(todo);
          }}
        >
          {title}
        </Checkbox>
        {details.length > 0 ?
          <span className="text-small text-dark-secondary pl-32">{details.join(' · ')}</span>
        : null}
      </div>
      {actions ?
        <ItemMenu
          label={t('supporterrand:todos.more_choices', { title })}
          choices={[
            {
              label: t('supporterrand:todos.edit'),
              icon: Pencil,
              onSelect: () => {
                actions.onEdit(todo);
              },
            },
            {
              label: t('supporterrand:todos.remove'),
              icon: Trash2,
              onSelect: () => {
                actions.onRemove(todo);
              },
            },
          ]}
        />
      : null}
    </li>
  );
};

export default TodoItem;
